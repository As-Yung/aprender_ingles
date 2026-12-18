import { useEffect, useRef, useState } from 'react';
import { Es } from '../../components/Es';
import { speak, stopSpeaking } from '../../core/speech/speech';
import { canHear, canHearWith, defaultEngine, listenTurn, type Engine, type TurnListener } from '../voice-chat/listen';
import { displayWord, scorePronunciation, type PronunciationResult, type WordResult } from './score';
import './pronunciation.css';

export interface DrillPhrase {
  en: string;
  es?: string;
}

export interface DrillSummary {
  /** Average of the best attempt per phrase (0..100). */
  score: number;
  /** Words that were still not right in the best attempt. */
  weak: string[];
}

type Phase = 'idle' | 'listening' | 'checking';

const STATUS_HINT: Record<WordResult['status'], string> = {
  ok: 'Good',
  close: 'Almost: listen and try again',
  missed: 'Not heard: listen and try again',
};

/** Average of the best attempt per phrase + the words that were not right yet. */
export function summarize(best: (PronunciationResult | null)[]): DrillSummary {
  const done = best.filter((b): b is PronunciationResult => Boolean(b));
  const score = done.length ? Math.round(done.reduce((s, b) => s + b.score, 0) / done.length) : 0;
  const weak = [
    ...new Set(done.flatMap((b) => b.words.filter((w) => w.status !== 'ok').map((w) => displayWord(w.word).toLowerCase()))),
  ].filter(Boolean);
  return { score, weak };
}

/** Say a phrase out loud and see, word by word, what the app understood. */
export function PronunciationDrill({
  phrases,
  level,
  onFinish,
  restartLabel = 'Practice again',
}: {
  phrases: DrillPhrase[];
  level?: string;
  onFinish?: (summary: DrillSummary) => void;
  restartLabel?: string;
}) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [error, setError] = useState('');
  const [best, setBest] = useState<(PronunciationResult | null)[]>(() => phrases.map(() => null));
  const [engine, setEngine] = useState<Engine>(defaultEngine);
  const listener = useRef<TurnListener | null>(null);
  const phrase = phrases[i];

  useEffect(() => {
    setI(0);
    setBest(phrases.map(() => null));
    setResult(null);
    setHeard(null);
  }, [phrases]);

  useEffect(
    () => () => {
      listener.current?.cancel();
      stopSpeaking();
    },
    [],
  );

  if (!canHear()) {
    return (
      <div className="card">
        This browser can't use the microphone for speech. Try an up-to-date Chrome or Edge.
      </div>
    );
  }

  const start = () => {
    if (!phrase) return;
    stopSpeaking();
    setError('');
    setInterim('');
    setHeard(null);
    setResult(null);
    setPhase('listening');
    listener.current = listenTurn(
      {
        lang: 'en-US',
        silenceMs: 1400,
        maxMs: 20_000,
        onInterim: setInterim,
        onTranscribing: () => setPhase('checking'),
        onDone: (text) => {
          listener.current = null;
          setPhase('idle');
          setInterim('');
          if (!text.trim()) {
            setError("I didn't hear anything. Tap the microphone and say the phrase.");
            return;
          }
          const r = scorePronunciation(phrase.en, text);
          setHeard(text);
          setResult(r);
          setBest((b) => b.map((x, k) => (k === i && (!x || r.score >= x.score) ? r : x)));
        },
        onError: (msg, code) => {
          listener.current = null;
          setPhase('idle');
          if (code === 'network' && engine === 'browser' && canHearWith('whisper')) {
            setEngine('whisper');
            setError('The browser speech service is not available here. Switched to in-page recognition: tap the microphone again.');
            return;
          }
          setError(msg);
        },
      },
      engine,
    );
  };

  if (!phrase) {
    const { score, weak } = summarize(best);
    return (
      <div className="card center">
        <div className="pron-score">{score}%</div>
        <p>Pronunciation score (best try of each phrase).</p>
        {weak.length > 0 ? (
          <>
            <p>Words to practise. Tap one to hear it:</p>
            <div className="pron-chips" style={{ justifyContent: 'center' }}>
              {weak.map((w) => (
                <button key={w} type="button" className="btn btn--ghost" onClick={() => void speak(w, { rate: 0.8 })}>
                  🔊 {w}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p>Every word was clear. Great job! 🎉</p>
        )}
        <button
          className="btn"
          type="button"
          style={{ marginTop: 'var(--space-4)' }}
          onClick={() => {
            setI(0);
            setBest(phrases.map(() => null));
            setResult(null);
            setHeard(null);
          }}
        >
          {restartLabel}
        </button>
      </div>
    );
  }

  const next = () => {
    listener.current?.cancel();
    stopSpeaking();
    setResult(null);
    setHeard(null);
    setError('');
    const n = i + 1;
    setI(n);
    if (n >= phrases.length && onFinish) {
      onFinish(summarize(best));
    }
  };

  const words = result?.words ?? phrase.en.split(/\s+/).filter(Boolean).map((w) => ({ word: w, status: undefined }));

  return (
    <div className="card">
      <div className="srs__meta">
        Phrase {i + 1}/{phrases.length}
        {best[i] ? ` · best ${best[i]!.score}%` : ''}
      </div>
      <p>Listen, then tap the microphone and say the phrase. Each word turns green, yellow or red.</p>
      <div className="pron-phrase" aria-live="polite">
        {words.map((w, k) => (
          <button
            key={k}
            type="button"
            className={`pron-word${w.status ? ` pron-word--${w.status}` : ''}`}
            title={w.status ? `${STATUS_HINT[w.status]}${'heard' in w && w.heard && w.status !== 'ok' ? ` (heard “${w.heard}”)` : ''}` : 'Tap to hear this word'}
            onClick={() => void speak(displayWord(w.word), { rate: 0.8 })}
          >
            {w.word}
          </button>
        ))}
      </div>
      {phrase.es && <Es text={phrase.es} level={level} block />}
      <div className="row" style={{ marginTop: 'var(--space-3)' }}>
        <button className="btn btn--ghost" type="button" onClick={() => void speak(phrase.en)} disabled={phase !== 'idle'}>
          🔊 Listen
        </button>
        <button className="btn btn--ghost" type="button" onClick={() => void speak(phrase.en, { rate: 0.7 })} disabled={phase !== 'idle'}>
          🐢 Slow
        </button>
        {phase === 'idle' && (
          <button className="btn" type="button" onClick={start}>
            🎙️ {result ? 'Try again' : 'Say it'}
          </button>
        )}
        {phase === 'listening' && (
          <button className="btn pron-mic--live" type="button" onClick={() => listener.current?.finish()}>
            ⏹ Done
          </button>
        )}
        {phase === 'checking' && (
          <button className="btn" type="button" disabled>
            ⏳ Checking…
          </button>
        )}
      </div>
      {phase === 'listening' && <p className="pron-heard">{interim && interim !== '…' ? `“${interim}”` : 'Listening… speak now'}</p>}
      {error && (
        <div className="feedback feedback--bad" role="alert">
          {error}
        </div>
      )}
      {result && (
        <div className={result.score >= 80 ? 'feedback feedback--ok' : 'feedback feedback--bad'} role="status">
          <strong>{result.score}% of the words were clear</strong>
          <p className="pron-heard">I heard: “{heard}”</p>
          <div className="pron-legend">
            <span className="ok">Good</span>
            <span className="close">Almost</span>
            <span className="missed">Say it again</span>
          </div>
          {result.score < 100 && <p>Tap a yellow or red word to hear it, then try again.</p>}
          <Es text="Verde = bien, amarillo = casi, rojo = repítela. Toca una palabra para escucharla." level={level} block />
          <button className="btn" type="button" onClick={next} style={{ marginTop: 'var(--space-2)' }}>
            {i + 1 >= phrases.length ? 'See results' : 'Next phrase'}
          </button>
        </div>
      )}
      {!result && phase === 'idle' && (
        <button className="btn btn--ghost" type="button" onClick={next} style={{ marginTop: 'var(--space-2)' }}>
          Skip
        </button>
      )}
    </div>
  );
}
