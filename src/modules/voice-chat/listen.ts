/**
 * Hears one turn of the learner: keeps the microphone open while they talk and
 * finishes by itself after a short silence (or when `finish()` is called).
 */
import { joinResults } from './talk';

interface RecEvent {
  results: ArrayLike<{ isFinal?: boolean; 0?: { transcript: string } }>;
}
interface Rec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecCtor = new () => Rec;

function ctor(): RecCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function canHear(): boolean {
  return Boolean(ctor());
}

export interface TurnListener {
  /** Stop listening now and keep what was heard. */
  finish(): void;
  /** Stop listening and throw away what was heard. */
  cancel(): void;
}

export interface ListenOptions {
  lang?: string;
  /** Silence (ms) after the learner spoke that ends the turn. */
  silenceMs?: number;
  /** Safety limit for one turn. */
  maxMs?: number;
  onInterim: (text: string) => void;
  /** Called once. Empty text = nothing was heard. */
  onDone: (text: string) => void;
  onError: (message: string) => void;
}

export function listenTurn(o: ListenOptions): TurnListener {
  const Ctor = ctor();
  if (!Ctor) {
    o.onError('This browser cannot hear you. Use Chrome, Edge or Safari.');
    return { finish() {}, cancel() {} };
  }
  const silenceMs = o.silenceMs ?? 1600;
  let text = '';
  let ended = false;
  let silence: ReturnType<typeof setTimeout> | undefined;
  const r = new Ctor();
  r.lang = o.lang ?? 'en-US';
  r.continuous = true;
  r.interimResults = true;
  r.maxAlternatives = 1;

  const done = (keep: boolean) => {
    if (ended) return;
    ended = true;
    clearTimeout(silence);
    clearTimeout(limit);
    r.onresult = null;
    r.onend = null;
    r.onerror = null;
    try {
      if (keep) r.stop();
      else r.abort();
    } catch {
      /* already stopped */
    }
    if (keep) o.onDone(text);
  };

  r.onresult = (e) => {
    text = joinResults(e.results);
    o.onInterim(text);
    clearTimeout(silence);
    if (text) silence = setTimeout(() => done(true), silenceMs);
  };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      ended = true;
      clearTimeout(silence);
      clearTimeout(limit);
      o.onError('Microphone blocked. Allow the microphone for this site in your browser and try again.');
      return;
    }
    if (e.error === 'network') {
      ended = true;
      clearTimeout(limit);
      o.onError('Speech recognition needs an internet connection. Check it and try again.');
      return;
    }
    // "no-speech", "aborted", "audio-capture": just end the turn with what we have.
    done(true);
  };
  r.onend = () => done(true);
  const limit = setTimeout(() => done(true), o.maxMs ?? 60_000);
  try {
    r.start();
  } catch {
    ended = true;
    clearTimeout(limit);
    o.onError('Could not start the microphone. Try again.');
  }
  return { finish: () => done(true), cancel: () => done(false) };
}
