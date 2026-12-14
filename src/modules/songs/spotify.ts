import { useSyncExternalStore } from 'react';
import type { MusicPlayer, PlayerEvents } from './players';

/**
 * Spotify (optional, needs Spotify Premium):
 *   - Login: OAuth "Authorization Code with PKCE". Only the public Client ID is in the app
 *     (build variable VITE_SPOTIFY_CLIENT_ID). There is NO client secret anywhere.
 *   - Tokens live ONLY in this module's memory (like the AI key): never in localStorage,
 *     cookies or our backend. They're gone on reload, sign-out or user change.
 *   - The one-time PKCE verifier survives the redirect in sessionStorage and is deleted right after.
 *   - Playback: Web Playback SDK (sdk.scdn.co) creates a player "device" in this tab.
 */

export const SPOTIFY_CLIENT_ID = (import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '').trim();
export const spotifyConfigured = () => /^[0-9a-f]{32}$/i.test(SPOTIFY_CLIENT_ID);

const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state';
const PKCE_KEY = 'songs.spotifyPkce';
const ACCOUNTS = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';

/** Must be registered EXACTLY in the Spotify app (dashboard → Redirect URIs). */
export function spotifyRedirectUri(): string {
  const base = import.meta.env.BASE_URL || '/';
  let origin = window.location.origin;
  // Spotify does not accept "localhost": use the loopback IP in development.
  if (origin.startsWith('http://localhost')) origin = origin.replace('localhost', '127.0.0.1');
  return origin + base;
}

export interface SpotifyState {
  status: 'off' | 'connecting' | 'ready' | 'error';
  error?: string;
  ownerId?: string;
}

let state: SpotifyState = { status: 'off' };
let token: { access: string; refresh: string; expires: number } | null = null;
const listeners = new Set<() => void>();
const set = (s: SpotifyState) => {
  state = s;
  listeners.forEach((l) => l());
};

export const getSpotifyState = () => state;
export function useSpotify(): SpotifyState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSpotifyState,
    () => state,
  );
}

export function disconnectSpotify(): void {
  token = null;
  sdkPlayer?.disconnect();
  sdkPlayer = null;
  deviceId = null;
  set({ status: 'off' });
}

/** Called by the auth layer: drop Spotify if the signed-in user changed or left. */
export function syncSpotifyOwner(userId: string | null): void {
  if (state.ownerId && state.ownerId !== userId) disconnectSpotify();
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startSpotifyLogin(ownerId: string, returnTo: string): Promise<void> {
  if (!spotifyConfigured()) throw new Error('Spotify is not configured yet.');
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const st = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const safeReturn = /^\/canciones(\/[a-z0-9-]+)?$/.test(returnTo) ? returnTo : '/canciones';
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state: st, returnTo: safeReturn, ownerId, ts: Date.now() }));
  const q = new URLSearchParams({
    client_id: SPOTIFY_CLIENT_ID,
    response_type: 'code',
    redirect_uri: spotifyRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: st,
    scope: SCOPES,
  });
  window.location.assign(`${ACCOUNTS}/authorize?${q}`);
}

async function tokenRequest(body: Record<string, string>) {
  const r = await fetch(`${ACCOUNTS}/api/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: SPOTIFY_CLIENT_ID, ...body }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!r.ok) throw new Error('Spotify did not accept the login. Try again.');
  const j = (await r.json()) as { access_token: string; refresh_token?: string; expires_in: number };
  token = { access: j.access_token, refresh: j.refresh_token ?? token?.refresh ?? '', expires: Date.now() + (j.expires_in - 60) * 1000 };
}

/**
 * Runs once at startup (main.tsx), before the router. If we're coming back from Spotify's login
 * page (?code=…&state=…), finishes the login and cleans the URL. Returns true if it handled a redirect.
 */
export function handleSpotifyRedirect(): boolean {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const err = params.get('error');
  const st = params.get('state');
  if ((!code && !err) || !st) return false;
  let saved: { verifier: string; state: string; returnTo: string; ownerId: string; ts: number } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) ?? 'null');
  } catch {
    saved = null;
  }
  sessionStorage.removeItem(PKCE_KEY);
  const base = import.meta.env.BASE_URL || '/';
  if (!saved || saved.state !== st || Date.now() - saved.ts > 10 * 60 * 1000) {
    window.history.replaceState(null, '', `${base}#/canciones`);
    set({ status: 'error', error: 'The Spotify login expired. Please try again.' });
    return true;
  }
  window.history.replaceState(null, '', `${base}#${saved.returnTo}`);
  if (err || !code) {
    set({ status: 'error', error: err === 'access_denied' ? 'You cancelled the Spotify login.' : 'Spotify login failed.', ownerId: saved.ownerId });
    return true;
  }
  set({ status: 'connecting', ownerId: saved.ownerId });
  const owner = saved.ownerId;
  void tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: spotifyRedirectUri(), code_verifier: saved.verifier })
    .then(() => set({ status: 'ready', ownerId: owner }))
    .catch((e: Error) => set({ status: 'error', error: e.message, ownerId: owner }));
  return true;
}

async function accessToken(): Promise<string> {
  if (!token) throw new Error('Connect Spotify first.');
  if (Date.now() > token.expires) {
    if (!token.refresh) {
      disconnectSpotify();
      throw new Error('Your Spotify session expired. Connect again.');
    }
    await tokenRequest({ grant_type: 'refresh_token', refresh_token: token.refresh });
  }
  return token.access;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  const r = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (r.status === 204) return null;
  if (r.status === 401) {
    disconnectSpotify();
    throw new Error('Your Spotify session expired. Connect again.');
  }
  if (r.status === 403) throw new Error('Spotify refused: you need Spotify Premium, and your account must be added to the app (Users and Access).');
  if (!r.ok) throw new Error('Spotify request failed.');
  return (await r.json()) as T;
}

export interface SpotifyTrack {
  uri: string;
  name: string;
  durationMs: number;
  artists: string;
  image?: string;
}

/** Finds the track on Spotify; prefers the version whose length is closest to `durationS`. */
export async function findTrack(title: string, artist: string, durationS: number): Promise<SpotifyTrack | null> {
  const mainArtist = (artist.split(/ ft\.| feat\.| & |,/)[0] ?? artist).trim();
  const q = `track:${title.replace(/[^\p{L}\p{N}' ]/gu, ' ')} artist:${mainArtist}`;
  const res = await api<{ tracks: { items: { uri: string; name: string; duration_ms: number; artists: { name: string }[]; album: { images: { url: string }[] } }[] } }>(
    `/search?type=track&limit=10&q=${encodeURIComponent(q)}`,
  );
  const items = res?.tracks.items ?? [];
  const best = [...items].sort((a, b) => Math.abs(a.duration_ms / 1000 - durationS) - Math.abs(b.duration_ms / 1000 - durationS))[0];
  if (!best) return null;
  return {
    uri: best.uri,
    name: best.name,
    durationMs: best.duration_ms,
    artists: best.artists.map((a) => a.name).join(', '),
    image: best.album.images.at(-1)?.url,
  };
}

// ---------------------------------------------------------------------------
// Web Playback SDK
// ---------------------------------------------------------------------------
interface SdkState {
  paused: boolean;
  position: number;
  duration: number;
  track_window: { current_track: { uri: string } };
}
interface SdkPlayer {
  connect(): Promise<boolean>;
  disconnect(): void;
  addListener(ev: string, cb: (x: never) => void): boolean;
  getCurrentState(): Promise<SdkState | null>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  seek(ms: number): Promise<void>;
  activateElement?(): Promise<void>;
}
declare global {
  interface Window {
    Spotify?: { Player: new (o: { name: string; getOAuthToken: (cb: (t: string) => void) => void; volume?: number }) => SdkPlayer };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

let sdk: Promise<void> | null = null;
let sdkPlayer: SdkPlayer | null = null;
let deviceId: string | null = null;

function loadSdk(): Promise<void> {
  if (window.Spotify) return Promise.resolve();
  if (!sdk) {
    sdk = new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => resolve();
      const s = document.createElement('script');
      s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.async = true;
      s.onerror = () => {
        sdk = null;
        reject(new Error('Could not load the Spotify player.'));
      };
      document.head.appendChild(s);
    });
  }
  return sdk;
}

async function ensureDevice(onError: (m: string) => void): Promise<SdkPlayer> {
  await loadSdk();
  if (sdkPlayer && deviceId) return sdkPlayer;
  const Player = window.Spotify!.Player;
  const p = new Player({
    name: 'Tech Talk English',
    volume: 0.8,
    getOAuthToken: (cb) => {
      void accessToken().then(cb, () => onError('Your Spotify session expired. Connect again.'));
    },
  });
  const ready = new Promise<string>((resolve, reject) => {
    p.addListener('ready', ({ device_id }: { device_id: string }) => resolve(device_id));
    p.addListener('account_error', () => reject(new Error('Spotify Premium is required to play full songs here.')));
    p.addListener('authentication_error', () => reject(new Error('Spotify login failed. Connect again.')));
    p.addListener('initialization_error', () => reject(new Error('This browser cannot play Spotify (try Chrome, Edge or Firefox on a computer).')));
    window.setTimeout(() => reject(new Error('The Spotify player did not start. Try again.')), 15000);
  });
  if (!(await p.connect())) throw new Error('Could not connect to Spotify.');
  deviceId = await ready;
  sdkPlayer = p;
  return p;
}

export async function createSpotifyPlayer(trackUri: string, ev: PlayerEvents): Promise<MusicPlayer> {
  const p = await ensureDevice((m) => ev.onError?.(m));
  await p.activateElement?.();
  await api(`/me/player/play?device_id=${encodeURIComponent(deviceId!)}`, { method: 'PUT', body: JSON.stringify({ uris: [trackUri] }) });
  let last = 0;
  let lastAt = performance.now();
  let isPlaying = true;
  let ended = false;
  const onState = (s: SdkState | null) => {
    if (!s) return;
    last = s.position / 1000;
    lastAt = performance.now();
    const now = !s.paused;
    if (now !== isPlaying) {
      isPlaying = now;
      ev.onPlayingChange?.(now);
    }
  };
  p.addListener('player_state_changed', onState as (x: never) => void);
  const poll = window.setInterval(() => {
    void p.getCurrentState().then((s) => {
      onState(s);
      if (s && s.duration && s.position >= s.duration - 800 && !ended) {
        ended = true;
        ev.onEnded?.();
      }
    });
  }, 500);
  ev.onReady?.();
  ev.onPlayingChange?.(true);
  return {
    play: () => void p.resume(),
    pause: () => void p.pause(),
    seek: (s) => {
      last = Math.max(0, s);
      lastAt = performance.now();
      void p.seek(Math.round(last * 1000));
    },
    time: () => (isPlaying ? last + (performance.now() - lastAt) / 1000 : last),
    playing: () => isPlaying,
    destroy: () => {
      window.clearInterval(poll);
      void p.pause().catch(() => undefined);
    },
  };
}
