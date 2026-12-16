/// <reference lib="webworker" />
/**
 * Runs the AI models off the main thread so the page never freezes:
 *  - Kokoro (same natural voice as the built-in audio, "af_heart") for uploaded books.
 *  - Marian opus-mt-en-es for English → Spanish when the browser has no built-in translator.
 *  - Whisper (base.en) to hear the learner in Talk when the browser has no speech recognition (Brave, Firefox).
 * Models are downloaded once from Hugging Face and cached by the browser.
 */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline, type TranslationPipeline } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';

export type WorkerRequest =
  | { id: number; type: 'tts'; text: string; speed: number; voice?: string }
  | { id: number; type: 'translate'; texts: string[] }
  | { id: number; type: 'stt'; audio: Float32Array };

export type WorkerResponse =
  | { id: number; type: 'audio'; audio: Float32Array; sampleRate: number }
  | { id: number; type: 'translation'; texts: string[] }
  | { id: number; type: 'transcript'; text: string }
  | { id: number; type: 'error'; message: string }
  | { type: 'progress'; model: ModelName; progress: number };

export type ModelName = 'voice' | 'translator' | 'ear';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

let configured = false;
function configure(base: string) {
  if (configured) return;
  configured = true;
  env.allowLocalModels = false;
  const wasm = env.backends.onnx.wasm!;
  wasm.wasmPaths = `${base}ort/`;
  // GitHub Pages can't send the headers needed for threads: run single-threaded.
  wasm.numThreads = 1;
  wasm.proxy = false;
}

/** Aggregated download progress (0..1) of the files of one model. */
function progressReporter(model: ModelName) {
  const files = new Map<string, { loaded: number; total: number }>();
  return (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== 'progress' || !p.file) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total ?? 0 });
    let loaded = 0;
    let total = 0;
    files.forEach((f) => {
      loaded += f.loaded;
      total += f.total;
    });
    if (total > 0) ctx.postMessage({ type: 'progress', model, progress: loaded / total } satisfies WorkerResponse);
  };
}

let tts: Promise<KokoroTTS> | null = null;
let translator: Promise<TranslationPipeline> | null = null;
let ear: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

const getEar = () =>
  (ear ??= (pipeline as unknown as (task: string, model: string, opts: object) => Promise<AutomaticSpeechRecognitionPipeline>)(
    'automatic-speech-recognition',
    'Xenova/whisper-base.en',
    { dtype: 'q8', progress_callback: progressReporter('ear') },
  ).catch((e) => {
    ear = null;
    throw e;
  }));

const getTts = () =>
  (tts ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: progressReporter('voice') as never,
  }).catch((e) => {
    tts = null;
    throw e;
  }));

const getTranslator = () =>
  (translator ??= (pipeline as unknown as (task: string, model: string, opts: object) => Promise<TranslationPipeline>)('translation', 'Xenova/opus-mt-en-es', {
    dtype: 'q8',
    progress_callback: progressReporter('translator'),
  }).catch((e) => {
    translator = null;
    throw e;
  }));

// Requests run one at a time (the models are single-threaded anyway); "tts" jumps the queue.
type Job = WorkerRequest & { base: string };
const queue: Job[] = [];
let busy = false;

async function run(job: Job) {
  configure(job.base);
  if (job.type === 'tts') {
    const model = await getTts();
    const out = await model.generate(job.text, { voice: (job.voice ?? 'af_heart') as 'af_heart', speed: job.speed });
    const audio = new Float32Array(out.audio);
    ctx.postMessage({ id: job.id, type: 'audio', audio, sampleRate: out.sampling_rate } satisfies WorkerResponse, [audio.buffer]);
  } else if (job.type === 'stt') {
    const model = await getEar();
    // English-only model: no language/task options (they throw).
    const r = (await model(job.audio)) as { text: string } | { text: string }[];
    const text = Array.isArray(r) ? r.map((x) => x.text).join(' ') : r.text;
    ctx.postMessage({ id: job.id, type: 'transcript', text } satisfies WorkerResponse);
  } else {
    const model = await getTranslator();
    const texts: string[] = [];
    for (const t of job.texts) {
      if (!t.trim()) {
        texts.push('');
        continue;
      }
      const r = (await model(t, { max_new_tokens: 400 } as never)) as { translation_text: string }[];
      texts.push(r[0]?.translation_text ?? '');
    }
    ctx.postMessage({ id: job.id, type: 'translation', texts } satisfies WorkerResponse);
  }
}

async function pump() {
  if (busy) return;
  busy = true;
  while (queue.length) {
    // Hearing the learner comes first (they are waiting), then the voice, then translations.
    let idx = queue.findIndex((j) => j.type === 'stt');
    if (idx < 0) idx = queue.findIndex((j) => j.type === 'tts');
    const job = queue.splice(idx >= 0 ? idx : 0, 1)[0]!;
    try {
      await run(job);
    } catch (e) {
      ctx.postMessage({ id: job.id, type: 'error', message: e instanceof Error ? e.message : String(e) } satisfies WorkerResponse);
    }
  }
  busy = false;
}

ctx.onmessage = (e: MessageEvent<WorkerRequest & { base: string }>) => {
  // A dedicated worker only hears from the page that created it; still, ignore anything
  // that claims another origin and anything that isn't one of our requests.
  if (e.origin && e.origin !== ctx.location.origin) return;
  const d = e.data;
  if (!d || typeof d.id !== 'number' || (d.type !== 'tts' && d.type !== 'translate' && d.type !== 'stt') || typeof d.base !== 'string') return;
  if (new URL(d.base).origin !== ctx.location.origin) return;
  queue.push(d);
  void pump();
};
