/**
 * Main-thread side of the AI helpers for uploaded books:
 *  - aiSpeak(): natural Kokoro voice generated in a worker, with a small cache and prefetch.
 *  - translateToSpanish(): the browser's built-in translator when it has one (Chrome/Edge),
 *    otherwise an open translation model in the worker.
 */
import type { ModelName, WorkerRequest, WorkerResponse } from './worker';

type Pending = { resolve: (r: WorkerResponse) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();
type ProgressFn = (model: ModelName, progress: number) => void;
const progressListeners = new Set<ProgressFn>();

export function onModelProgress(fn: ProgressFn): () => void {
  progressListeners.add(fn);
  return () => progressListeners.delete(fn);
}

export function aiSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';
}

function base(): string {
  const b = (import.meta.env?.BASE_URL as string | undefined) ?? '/';
  return new URL(b.endsWith('/') ? b : `${b}/`, location.href).href;
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
    const m = e.data;
    if (m.type === 'progress') {
      progressListeners.forEach((fn) => fn(m.model, m.progress));
      return;
    }
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.type === 'error') p.reject(new Error(m.message));
    else p.resolve(m);
  };
  worker.onerror = (e) => {
    pending.forEach((p) => p.reject(new Error(e.message || 'AI worker failed')));
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}

type Req = WorkerRequest extends infer R ? (R extends unknown ? Omit<R, 'id'> : never) : never;

function call(req: Req): Promise<WorkerResponse> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    const transfer = req.type === 'stt' ? [req.audio.buffer as ArrayBuffer] : [];
    getWorker().postMessage({ ...req, id, base: base() }, transfer);
  });
}

/* ------------------------------------------------------------------ */
/* Hearing (Whisper)                                                   */
/* ------------------------------------------------------------------ */

/** Turns 16 kHz mono audio into English text with Whisper, in the browser. */
export async function aiTranscribe(audio16k: Float32Array): Promise<string> {
  const r = await call({ type: 'stt', audio: audio16k });
  if (r.type !== 'transcript') throw new Error('unexpected');
  return r.text;
}

/** Downloads the Whisper model ahead of time (about 80 MB the first time). */
export async function aiWarmUpEar(): Promise<void> {
  await aiTranscribe(new Float32Array(16000));
}

/* ------------------------------------------------------------------ */
/* Voice                                                               */
/* ------------------------------------------------------------------ */

interface Clip {
  audio: Float32Array;
  sampleRate: number;
}
const clips = new Map<string, Promise<Clip>>();
const MAX_CLIPS = 40;

function clip(text: string, speed: number, voice?: string): Promise<Clip> {
  const key = `${voice ?? ''}\n${speed}\n${text}`;
  let p = clips.get(key);
  if (!p) {
    p = call({ type: 'tts', text, speed, voice }).then((r) => {
      if (r.type !== 'audio') throw new Error('unexpected');
      return { audio: r.audio, sampleRate: r.sampleRate };
    });
    p.catch(() => clips.delete(key));
    clips.set(key, p);
    while (clips.size > MAX_CLIPS) clips.delete(clips.keys().next().value!);
  }
  return p;
}

/** Start generating upcoming sentences while the current one plays. */
export function aiPrefetch(texts: string[], speed: number, voice?: string): void {
  texts.forEach((t) => t.trim() && void clip(t, speed, voice).catch(() => undefined));
}

let audioCtx: AudioContext | null = null;
let current: { source: AudioBufferSourceNode; done: () => void } | null = null;
let token = 0;

/** Call inside a click/tap: phones only allow audio from a context created or resumed there. */
export async function aiUnlockAudio(): Promise<void> {
  audioCtx ??= new AudioContext();
  if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => undefined);
}

/** Loads the voice model (downloads it the first time) without speaking. */
export async function aiWarmUp(voice?: string): Promise<void> {
  await clip('Hi.', 1, voice);
}

/** Plays one sentence with the AI voice. Resolves when it ends or is stopped. */
export async function aiSpeak(text: string, speed = 1, voice?: string): Promise<void> {
  const my = ++token;
  aiStop(false);
  // Create/resume the audio context right away (inside the click) so phones allow playback.
  await aiUnlockAudio();
  const c = await clip(text, speed, voice);
  if (my !== token) return;
  const ac = audioCtx!;
  const buf = ac.createBuffer(1, c.audio.length, c.sampleRate);
  buf.copyToChannel(c.audio as Float32Array<ArrayBuffer>, 0);
  const source = ac.createBufferSource();
  source.buffer = buf;
  source.connect(ac.destination);
  await new Promise<void>((resolve) => {
    const done = () => {
      if (current?.source === source) current = null;
      resolve();
    };
    source.onended = done;
    current = { source, done };
    source.start();
  });
}

export function aiStop(bump = true): void {
  if (bump) token++;
  if (current) {
    const c = current;
    current = null;
    try {
      c.source.onended = null;
      c.source.stop();
    } catch {
      /* already stopped */
    }
    c.done();
  }
}

/* ------------------------------------------------------------------ */
/* Translation                                                         */
/* ------------------------------------------------------------------ */

interface BuiltInTranslator {
  translate(text: string): Promise<string>;
}
interface TranslatorStatic {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(o: { sourceLanguage: string; targetLanguage: string }): Promise<BuiltInTranslator>;
}

let builtIn: Promise<BuiltInTranslator | null> | null = null;

const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

/** Chrome/Edge on-device translator (no download from us, very good quality). */
function getBuiltIn(): Promise<BuiltInTranslator | null> {
  builtIn ??= (async () => {
    const T = (globalThis as unknown as { Translator?: TranslatorStatic }).Translator;
    if (!T) return null;
    try {
      const opts = { sourceLanguage: 'en', targetLanguage: 'es' };
      const a = await withTimeout(T.availability(opts), 3000);
      if (a === 'unavailable') return null;
      // "downloadable" needs a download (and a click) on Chrome: don't wait forever for it.
      return await withTimeout(T.create(opts), a === 'available' ? 5000 : 15000);
    } catch {
      return null;
    }
  })();
  return builtIn;
}

/** Translates sentences to Spanish, keeping the order. Calls `onEach` as soon as each one is ready. */
export async function translateToSpanish(texts: string[], onEach?: (i: number, es: string) => void): Promise<string[]> {
  const out: string[] = new Array(texts.length).fill('');
  const t = await getBuiltIn();
  if (t) {
    for (let i = 0; i < texts.length; i++) {
      out[i] = texts[i]!.trim() ? await t.translate(texts[i]!) : '';
      onEach?.(i, out[i]!);
    }
    return out;
  }
  // Small batches so the reader fills in progressively.
  for (let i = 0; i < texts.length; i += 4) {
    const r = await call({ type: 'translate', texts: texts.slice(i, i + 4) });
    if (r.type !== 'translation') throw new Error('unexpected');
    r.texts.forEach((es, k) => {
      out[i + k] = es;
      onEach?.(i + k, es);
    });
  }
  return out;
}

/**
 * One short text with the browser's built-in translator only (Chrome/Edge), never downloading a model.
 * Returns null where there is no built-in translator. Used for single missed words in songs/scenes.
 */
export async function quickTranslate(text: string): Promise<string | null> {
  const t = await getBuiltIn();
  if (!t || !text.trim()) return null;
  try {
    return (await withTimeout(t.translate(text), 4000)).trim() || null;
  } catch {
    return null;
  }
}
