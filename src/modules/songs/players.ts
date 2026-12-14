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
  /** Playback speed (YouTube only: 0.75 = slower, for hard lines). */
  setRate?(rate: number): void;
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
  setPlaybackRate?(rate: number): void;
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
  const p = new YT.Player(mount, {
    host: 'https://www.youtube-nocookie.com',
    videoId,
    width: '100%',
    height: '100%',
    playerVars: { playsinline: 1, rel: 0, cc_load_policy: 0, iv_load_policy: 3, origin: window.location.origin },
    events: {
      onReady: () => ev.onReady?.(),
      onStateChange: (e: { data: number }) => {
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
    setRate: (r) => p.setPlaybackRate?.(r),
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
