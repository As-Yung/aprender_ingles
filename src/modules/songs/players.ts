/**
 * One small interface for both music sources, so the exercise doesn't care where the audio comes from.
 *   - YouTube: IFrame Player API (privacy-enhanced youtube-nocookie host). Works without Premium.
 *   - Spotify: Web Playback SDK (spotify.ts). Needs Spotify Premium.
 */
export interface MusicPlayer {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  /** Current position in seconds (synchronous: last known value). */
  time(): number;
  playing(): boolean;
  /** Length of what is playing, in seconds (YouTube only; 0 while unknown). */
  duration?(): number;
  /** Playback speed (YouTube only: 0.75 = slower, for hard lines). */
  setRate?(rate: number): void;
  /**
   * YouTube only: show or hide the video's own English captions, drawn by the YouTube player.
   * The text comes from YouTube at play time; we never copy or store it.
   */
  setCaptions?(on: boolean): void;
  destroy(): void;
}

export interface PlayerEvents {
  onReady?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
  onError?: (message: string) => void;
}

// ---------------------------------------------------------------------------
// YouTube
// ---------------------------------------------------------------------------
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  getDuration?(): number;
  setPlaybackRate?(rate: number): void;
  loadModule?(name: string): void;
  unloadModule?(name: string): void;
  setOption?(module: string, option: string, value: unknown): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApi: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApi) {
    ytApi = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        if (window.YT) resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => {
        ytApi = null;
        reject(new Error('Could not load the YouTube player. Check your connection or ad blocker.'));
      };
      document.head.appendChild(s);
    });
  }
  return ytApi;
}

const YT_ERRORS: Record<number, string> = {
  2: 'Invalid video.',
  5: 'This video cannot play in the browser player.',
  100: 'The video was removed or is private.',
  101: 'The owner does not allow this video outside YouTube.',
  150: 'The owner does not allow this video outside YouTube.',
  153: 'YouTube blocked the player. Try reloading the page.',
};

export async function createYouTubePlayer(host: HTMLElement, videoId: string, ev: PlayerEvents): Promise<MusicPlayer> {
  const YT = await loadYouTubeApi();
  const mount = document.createElement('div');
  host.replaceChildren(mount);
  let last = 0;
  let isPlaying = false;
  let timer = 0;
  let wantCaptions = false;
  // The captions module only exists once the video has started, so this runs again on every "playing".
  const applyCaptions = () => {
    try {
      if (wantCaptions) {
        p.loadModule?.('captions');
        p.setOption?.('captions', 'track', { languageCode: 'en' });
      } else p.unloadModule?.('captions');
    } catch {
      /* player not ready yet */
    }
  };
  const p = new YT.Player(mount, {
    host: 'https://www.youtube-nocookie.com',
    videoId,
    width: '100%',
    height: '100%',
    playerVars: { playsinline: 1, rel: 0, cc_load_policy: 0, cc_lang_pref: 'en', hl: 'en', iv_load_policy: 3, origin: window.location.origin },
    events: {
      onReady: () => ev.onReady?.(),
      onStateChange: (e: { data: number }) => {
        if (e.data === 1) applyCaptions();
        // 1 playing, 2 paused, 0 ended, 3 buffering
        const now = e.data === 1;
        if (now !== isPlaying) {
          isPlaying = now;
          ev.onPlayingChange?.(now);
        }
        if (e.data === 0) ev.onEnded?.();
      },
      onError: (e: { data: number }) => ev.onError?.(YT_ERRORS[e.data] ?? 'The video could not be played.'),
    },
  });
  timer = window.setInterval(() => {
    try {
      last = p.getCurrentTime?.() ?? last;
    } catch {
      /* not ready */
    }
  }, 100);
  return {
    play: () => p.playVideo?.(),
    pause: () => p.pauseVideo?.(),
    seek: (s) => {
      last = Math.max(0, s);
      p.seekTo?.(last, true);
    },
    time: () => {
      try {
        return p.getCurrentTime?.() ?? last;
      } catch {
        return last;
      }
    },
    playing: () => isPlaying,
    duration: () => {
      try {
        return p.getDuration?.() ?? 0;
      } catch {
        return 0;
      }
    },
    setRate: (r) => p.setPlaybackRate?.(r),
    setCaptions: (on) => {
      wantCaptions = on;
      applyCaptions();
    },
    destroy: () => {
      window.clearInterval(timer);
      try {
        p.destroy();
      } catch {
        /* ignore */
      }
      host.replaceChildren();
    },
  };
}

export interface YouTubeInfo {
  title: string;
  /** Channel name (e.g. "Adele", "Coldplay - Topic"). */
  author: string;
  /** Seconds. */
  duration: number;
}

/**
 * Reads a video's title, channel and length with a hidden IFrame player (no API key, no extra host).
 * Rejects with a friendly message if the video can't be embedded.
 */
export async function getYouTubeInfo(videoId: string): Promise<YouTubeInfo> {
  const YT = await loadYouTubeApi();
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.className = 'sg-probe';
  const mount = document.createElement('div');
  host.appendChild(mount);
  document.body.appendChild(host);
  let p: (YTPlayer & { getVideoData?: () => { title?: string; author?: string }; getDuration?: () => number }) | null = null;
  try {
    return await new Promise<YouTubeInfo>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('YouTube did not answer. Check the link and try again.')), 15000);
      p = new YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        width: '200',
        height: '120',
        playerVars: { playsinline: 1, origin: window.location.origin },
        events: {
          onReady: () => {
            let tries = 0;
            const poll = window.setInterval(() => {
              const d = p?.getVideoData?.() ?? {};
              const duration = p?.getDuration?.() ?? 0;
              if ((d.title && duration > 0) || ++tries > 40) {
                window.clearInterval(poll);
                window.clearTimeout(timeout);
                if (!d.title || !duration) reject(new Error('Could not read this video. Check the link.'));
                else resolve({ title: d.title, author: d.author ?? '', duration });
              }
            }, 250);
          },
          onError: (e: { data: number }) => {
            window.clearTimeout(timeout);
            reject(new Error(YT_ERRORS[e.data] ?? 'The video could not be played.'));
          },
        },
      });
    });
  } finally {
    try {
      (p as YTPlayer | null)?.destroy();
    } catch {
      /* ignore */
    }
    host.remove();
  }
}

/**
 * Turns a YouTube title like "Adele - Hello (Official Music Video) [4K]" + channel into a lyrics search.
 * Returns the cleaned "artist title" query and the separate parts when they can be told apart.
 */
export function songQueryFromVideo(title: string, author: string): { query: string; artist: string; track: string } {
  const clean = (s: string) =>
    s
      .replace(/[([{][^)\]}]*(official|video|audio|lyric|lyrics|letra|visualizer|hd|4k|remaster|live|explicit|clean|mv|m\/v)[^)\]}]*[)\]}]/gi, ' ')
      .replace(/\b(official (music )?video|official audio|lyric video|lyrics|with lyrics|hd|4k)\b/gi, ' ')
      .replace(/\s+(ft\.?|feat\.?|featuring)\s.*$/i, '')
      .replace(/["“”]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const channel = author.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s*Official$/i, '').trim();
  const t = clean(title);
  const m = t.match(/^(.+?)\s+[-–—|]\s+(.+)$/);
  const artist = m ? m[1]!.trim() : channel;
  const track = m ? clean(m[2]!) : t;
  return { query: `${artist} ${track}`.trim(), artist, track };
}
