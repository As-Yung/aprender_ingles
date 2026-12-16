/**
 * Hears one turn of the learner: keeps the microphone open while they talk and
 * finishes by itself after a short silence (or when `finish()` is called).
 *
 * Two engines:
 *  - "browser": the browser's speech recognition (Chrome, Edge, Safari). Fast, but it uses
 *    the browser maker's online service, which Brave blocks.
 *  - "whisper": records the microphone and transcribes with Whisper inside the page
 *    (works in Brave and Firefox; the model downloads once).
 */
import { aiSupported, aiTranscribe } from '../audiobooks/ai/client';
import { cleanTranscript, joinResults, resampleTo16k } from './talk';

export type Engine = 'browser' | 'whisper';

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

function isAndroid(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

/** Brave exposes speech recognition but blocks the service behind it. */
export function isBrave(): boolean {
  return typeof navigator !== 'undefined' && 'brave' in navigator;
}

function canRecord(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && aiSupported();
}

export function canHearWith(engine: Engine): boolean {
  return engine === 'browser' ? Boolean(ctor()) && !isBrave() : canRecord();
}

export function defaultEngine(): Engine {
  return canHearWith('browser') ? 'browser' : 'whisper';
}

/** Kept for simple checks: can this browser hear the learner at all? */
export function canHear(): boolean {
  return canHearWith('browser') || canHearWith('whisper');
}

export interface TurnListener {
  /** Stop listening now and keep what was heard. */
  finish(): void;
  /** Stop listening and throw away what was heard. */
  cancel(): void;
}

export type ListenErrorCode = 'blocked' | 'network' | 'other';

export interface ListenOptions {
  lang?: string;
  /** Silence (ms) after the learner spoke that ends the turn. */
  silenceMs?: number;
  /** Safety limit for one turn. */
  maxMs?: number;
  onInterim: (text: string) => void;
  /** Whisper only: the recording ended and is being turned into text. */
  onTranscribing?: () => void;
  /** Called once. Empty text = nothing was heard. */
  onDone: (text: string) => void;
  onError: (message: string, code: ListenErrorCode) => void;
}

export function listenTurn(o: ListenOptions, engine: Engine = defaultEngine()): TurnListener {
  return engine === 'whisper' ? listenWhisper(o) : listenBrowser(o);
}

function listenBrowser(o: ListenOptions): TurnListener {
  const Ctor = ctor();
  if (!Ctor) {
    o.onError('This browser cannot hear you. Use Chrome or Edge.', 'other');
    return { finish() {}, cancel() {} };
  }
  const silenceMs = o.silenceMs ?? 1600;
  let text = '';
  let ended = false;
  let silence: ReturnType<typeof setTimeout> | undefined;
  const r = new Ctor();
  r.lang = o.lang ?? 'en-US';
  // Android Chrome's continuous mode repeats the same phrase in several results:
  // one phrase per turn is cleaner there (it still waits for a natural pause).
  r.continuous = !isAndroid();
  r.interimResults = true;
  r.maxAlternatives = 1;

  const stopAll = () => {
    ended = true;
    clearTimeout(silence);
    clearTimeout(limit);
    r.onresult = null;
    r.onend = null;
    r.onerror = null;
  };
  const done = (keep: boolean) => {
    if (ended) return;
    stopAll();
    try {
      if (keep) r.stop();
      else r.abort();
    } catch {
      /* already stopped */
    }
    if (keep) o.onDone(text);
  };
  const fail = (msg: string, code: ListenErrorCode) => {
    if (ended) return;
    stopAll();
    try {
      r.abort();
    } catch {
      /* already stopped */
    }
    o.onError(msg, code);
  };

  r.onresult = (e) => {
    text = joinResults(e.results);
    o.onInterim(text);
    clearTimeout(silence);
    // Non-continuous mode (Android) ends by itself at the pause.
    if (text && r.continuous) silence = setTimeout(() => done(true), silenceMs);
  };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      // Brave and some privacy settings report the blocked service as "not allowed" too.
      if (e.error === 'service-not-allowed') return fail('Speech service blocked by the browser.', 'network');
      return fail('Microphone blocked. Allow the microphone for this site in your browser and try again.', 'blocked');
    }
    if (e.error === 'network') return fail('Speech recognition service not reachable.', 'network');
    // "no-speech", "aborted", "audio-capture": just end the turn with what we have.
    done(true);
  };
  r.onend = () => done(true);
  const limit = setTimeout(() => done(true), o.maxMs ?? 60_000);
  try {
    r.start();
  } catch {
    fail('Could not start the microphone. Try again.', 'other');
  }
  return { finish: () => done(true), cancel: () => done(false) };
}

function listenWhisper(o: ListenOptions): TurnListener {
  const silenceMs = o.silenceMs ?? 1300;
  // Whisper reads up to 30 seconds at a time.
  const maxMs = Math.min(o.maxMs ?? 28_000, 28_000);
  const NO_SPEECH_MS = 10_000;
  let ended = false;
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let proc: ScriptProcessorNode | null = null;
  const chunks: Float32Array[] = [];
  let samples = 0;
  let rate = 48000;
  let floor = 0;
  let floorN = 0;
  let spoke = false;
  let lastVoice = 0;

  const cleanup = () => {
    if (proc) proc.onaudioprocess = null;
    try {
      proc?.disconnect();
    } catch {
      /* ignore */
    }
    stream?.getTracks().forEach((t) => t.stop());
    void ctx?.close().catch(() => undefined);
    stream = null;
    ctx = null;
    proc = null;
  };

  const stop = (keep: boolean, manual = false) => {
    if (ended) return;
    ended = true;
    cleanup();
    if (!keep) return;
    const heardEnough = spoke || (manual && samples / rate > 0.8);
    if (!heardEnough || chunks.length === 0) return o.onDone('');
    const all = new Float32Array(samples);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.length;
    }
    o.onTranscribing?.();
    aiTranscribe(resampleTo16k(all, rate))
      .then((t) => o.onDone(cleanTranscript(t)))
      .catch(() => o.onError('Could not understand the recording. Try again.', 'other'));
  };

  void (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch {
      ended = true;
      o.onError('Microphone blocked. Allow the microphone for this site in your browser and try again.', 'blocked');
      return;
    }
    if (ended) {
      cleanup();
      return;
    }
    ctx = new AudioContext();
    rate = ctx.sampleRate;
    const src = ctx.createMediaStreamSource(stream);
    proc = ctx.createScriptProcessor(4096, 1, 1);
    proc.onaudioprocess = (e) => {
      if (ended) return;
      const data = new Float32Array(e.inputBuffer.getChannelData(0));
      chunks.push(data);
      samples += data.length;
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i]! * data[i]!;
      const rms = Math.sqrt(sum / data.length);
      const t = (samples / rate) * 1000;
      // First ~300 ms: measure the background noise.
      if (t < 300) {
        floor = (floor * floorN + rms) / ++floorN;
        return;
      }
      const threshold = Math.max(0.012, floor * 2.5);
      if (rms > threshold) {
        if (!spoke) o.onInterim('…');
        spoke = true;
        lastVoice = t;
      }
      if (spoke && t - lastVoice > silenceMs) stop(true);
      else if (!spoke && t > NO_SPEECH_MS) stop(true);
      else if (t > maxMs) stop(true);
    };
    src.connect(proc);
    // Chrome only runs the processor when it is connected to the output (it outputs silence).
    proc.connect(ctx.destination);
  })();

  return { finish: () => stop(true, true), cancel: () => stop(false) };
}
