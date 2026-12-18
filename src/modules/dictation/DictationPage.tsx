import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Es } from '../../components/Es';
import { SpeakButton } from '../../components/SpeakButton';
import { LEVELS, loadLevel } from '../../content';
import type { Level, LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { canPlayAudio, speak, stopSpeaking } from '../../core/speech/speech';
import { reportActivity } from '../rewards/events';
import { suggestedLevel } from '../words/logic';
import { DiffLegend, DiffView } from './DiffView';
import {
  MODE_INFO,
  PASS,
  addRecent,
  collectItems,
  getBest,
  getRecent,
  hintFor,
  missedWordKeys,
  modeFor,
  pickRound,
  saveBest,
  scoreAnswer,
  type DictationItem,
  type DictationMode,
  type DiffToken,
} from './logic';
import './dictation.css';

interface Answer {
  item: DictationItem;
  typed: string;
  diff: DiffToken[];
  score: number;
  hint: boolean;
}

type View = { kind: 'home' } | { kind: 'play'; items: DictationItem[]; pool: DictationItem[]; level: LevelId; mode: DictationMode; round: number };

/**
 * ✍️ Dictation: listen to a word or sentence from the course and type it. The correction is
 * word by word (right / small typo / wrong / missed), with the Spanish translation, and the
 * course words you get wrong become Bug Hunt bugs.
 */
export default function DictationPage() {
  const { data } = useProgress();
  const [view, setView] = useState<View>({ kind: 'home' });
  const location = useLocation();
  // Tapping "Dictation" in the menu during a round goes back to the start screen.
  useEffect(() => setView({ kind: 'home' }), [location.key]);
  useEffect(() => () => stopSpeaking(), []);

  if (!canPlayAudio()) {
    return <div className="card">Your browser can't play audio. Try an up-to-date Chrome, Edge or Safari.</div>;
  }
  if (view.kind === 'play') {
    return (
      <Round
        key={view.round}
        items={view.items}
        pool={view.pool}
        level={view.level}
        mode={view.mode}
        onExit={() => setView({ kind: 'home' })}
        onAgain={(items) => setView({ ...view, items, round: view.round + 1 })}
      />
    );
  }
  return <Home defaultLevel={suggestedLevel(data.topics)} onStart={(items, pool, level, mode) => setView({ kind: 'play', items, pool, level, mode, round: Date.now() })} />;
}

// ---------------------------------------------------------------- start screen

function Home({ defaultLevel, onStart }: { defaultLevel: LevelId; onStart: (items: DictationItem[], pool: DictationItem[], level: LevelId, mode: DictationMode) => void }) {
  const [levelId, setLevelId] = useState<LevelId>(defaultLevel);
  const [mode, setMode] = useState<DictationMode>(defaultLevel === 'a1' ? 'words' : 'short');
  const [level, setLevel] = useState<Level | null>(null);
  const best = getBest();

  useEffect(() => {
    let cancel = false;
    setLevel(null);
    void loadLevel(levelId).then((l) => !cancel && setLevel(l));
    return () => {
      cancel = true;
    };
  }, [levelId]);

  const items = useMemo(() => (level ? collectItems(level) : []), [level]);
  const count = (m: DictationMode) => items.filter((i) => modeFor(i.en) === m).length;

  return (
    <div className="dict">
      <section className="dict-hero">
        <div>
          <p className="eyebrow">Listening practice</p>
          <h1>✍️ Dictation</h1>
          <p className="muted">
            Listen to a word or sentence and type exactly what you hear. You'll see which words you got right, which ones had a small typo and
            which ones you missed. It trains your ear and your spelling at the same time.
          </p>
          <Es text="Escucha y escribe lo que oyes. Verás palabra por palabra qué acertaste y qué no." block />
        </div>
        <ul className="dict-how">
          <li>🔊 Replay as many times as you want</li>
          <li>🐢 Slow mode for tricky sentences</li>
          <li>💡 Hint shows the first letter of each word</li>
          <li>🐛 Course words you miss go to Bug Hunt</li>
        </ul>
      </section>

      <section className="card dict-setup">
        <h2>1. Pick your level</h2>
        <div className="row dict-chips">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`chip${l.id === levelId ? ' is-selected' : ''}`}
              onClick={() => setLevelId(l.id)}
              title={l.label}
              style={{ borderColor: l.id === levelId ? l.color : undefined }}
            >
              {l.name} <small className="muted">{l.label}</small>
            </button>
          ))}
        </div>
        <h2>2. What do you want to hear?</h2>
        <div className="dict-modes">
          {(Object.keys(MODE_INFO) as DictationMode[]).map((m) => {
            const b = best[`${levelId}/${m}`];
            return (
              <button key={m} type="button" className={`dict-mode${m === mode ? ' is-selected' : ''}`} onClick={() => setMode(m)} disabled={!!level && count(m) === 0}>
                <span className="dict-mode__emoji">{MODE_INFO[m].emoji}</span>
                <strong>{MODE_INFO[m].label}</strong>
                <span className="muted">{MODE_INFO[m].hint}</span>
                <span className="muted">
                  {level ? `${count(m)} to practice` : '…'}
                  {b !== undefined && ` · best ${b}%`}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn--big"
          disabled={!level || count(mode) === 0}
          onClick={() => {
            const round = pickRound(items, mode, getRecent());
            if (round.length) onStart(round, items, levelId, mode);
          }}
        >
          ▶ Start ({Math.min(10, count(mode))} {mode === 'words' ? 'words' : 'sentences'})
        </button>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- one round

function Round({
  items,
  pool,
  level,
  mode,
  onExit,
  onAgain,
}: {
  items: DictationItem[];
  pool: DictationItem[];
  level: LevelId;
  mode: DictationMode;
  onExit: () => void;
  onAgain: (items: DictationItem[]) => void;
}) {
  const { recordAnswer, recordActivity } = useProgress();
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState(false);
  const [plays, setPlays] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [record, setRecord] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const item = items[i];
  const current = answers[i];

  const play = (rate?: number) => {
    if (!item) return;
    setPlays((p) => p + 1);
    void speak(item.en, { rate });
  };

  // Plays each new item automatically.
  useEffect(() => {
    if (!item) return;
    setPlays(1);
    void speak(item.en);
    inputRef.current?.focus();
  }, [item]);

  useEffect(() => {
    if (current) nextRef.current?.focus();
  }, [current]);

  // End of round: streak, XP, best score.
  useEffect(() => {
    if (item || finished.current || answers.length === 0) return;
    finished.current = true;
    const pct = Math.round((answers.reduce((s, a) => s + a.score, 0) / answers.length) * 100);
    addRecent(answers.map((a) => a.item.id));
    setRecord(saveBest(level, mode, pct));
    recordActivity();
    if (answers.length >= 5) reportActivity('game');
  }, [item, answers, level, mode, recordActivity]);

  const check = (giveUp = false) => {
    if (!item || current) return;
    const text = giveUp ? '' : typed;
    if (!giveUp && !text.trim()) return;
    const { diff, score } = scoreAnswer(item.en, text, hint);
    const { missed, right } = missedWordKeys(item, diff);
    missed.forEach((k) => recordAnswer(k, false));
    right.forEach((k) => recordAnswer(k, true));
    setAnswers((a) => [...a, { item, typed: text, diff, score, hint }]);
  };

  const next = () => {
    setTyped('');
    setHint(false);
    setI((x) => x + 1);
  };

  if (!item) {
    const pct = Math.round((answers.reduce((s, a) => s + a.score, 0) / Math.max(1, answers.length)) * 100);
    const wrong = answers.filter((a) => a.score < PASS);
    const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;
    return (
      <div className="dict">
        <section className="card center dict-result">
          <div className="dict-result__stars" aria-label={`${stars} of 3 stars`}>
            {'⭐'.repeat(stars)}
            {'☆'.repeat(3 - stars)}
          </div>
          <div className="quiz-result__score">{pct}%</div>
          <p>
            {answers.length - wrong.length} of {answers.length} right{record ? ' · 🏆 New best!' : ''}
          </p>
          <p className="muted">{pct >= 90 ? 'Great ear! Try a harder mode.' : pct >= 70 ? 'Nice work. Replay the ones you missed.' : 'Keep going: slow mode and hints help at first.'}</p>
          <div className="row dict-result__actions">
            {wrong.length > 0 && (
              <button type="button" className="btn" onClick={() => onAgain(wrong.map((a) => a.item))}>
                🔁 Practice the {wrong.length} I missed
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={() => onAgain(pickRound(pool, mode, getRecent()))}>
              ▶ New round
            </button>
            <button type="button" className="btn btn--ghost" onClick={onExit}>
              ↩ Change level
            </button>
          </div>
        </section>
        {wrong.length > 0 && (
          <section className="card">
            <h2>To review</h2>
            <ul className="dict-review">
              {wrong.map((a) => (
                <li key={a.item.id}>
                  <div className="row">
                    <SpeakButton text={a.item.en} small />
                    <SpeakButton text={a.item.en} rate={0.7} small label="Slow" />
                    <strong>{a.item.en}</strong>
                  </div>
                  <p className="muted">You typed: “{a.typed || '—'}”</p>
                  {a.item.es && <Es text={a.item.es} level={level} block />}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="dict">
      <div className="dict-top">
        <button type="button" className="btn btn--ghost" onClick={onExit}>
          ← Exit
        </button>
        <span className="muted">
          {MODE_INFO[mode].emoji} {level.toUpperCase()} · {i + 1} / {items.length}
        </span>
      </div>
      <div className="progress-bar" aria-hidden="true">
        <span style={{ width: `${(i / items.length) * 100}%` }} />
      </div>

      <section className="card dict-play">
        <p className="dict-play__ask">Listen and type what you hear</p>
        <div className="dict-play__buttons">
          <button type="button" className="dict-big" onClick={() => play()} aria-label="Listen again">
            🔊
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => play(0.7)}>
            🐢 Slow
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => setHint(true)} disabled={hint || !!current} title="Shows the first letter of each word (max score 70%)">
            💡 Hint
          </button>
        </div>
        <p className="muted dict-play__meta">
          Played {plays} {plays === 1 ? 'time' : 'times'} · {item.topicTitle}
        </p>
        {hint && !current && <p className="dict-hint">{hintFor(item.en)}</p>}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (current) next();
            else check();
          }}
        >
          <input
            ref={inputRef}
            className="input dict-input"
            value={typed}
            maxLength={300}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type what you hear…"
            aria-label="Your answer"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            readOnly={!!current}
          />
          {!current ? (
            <div className="row">
              <button className="btn" type="submit" disabled={!typed.trim()}>
                Check
              </button>
              <button className="btn btn--ghost" type="button" onClick={() => check(true)}>
                I don't know
              </button>
            </div>
          ) : (
            <div className={current.score >= PASS ? 'feedback feedback--ok' : 'feedback feedback--bad'} role="status">
              <strong>
                {current.score >= PASS ? '✅' : current.score >= 0.5 ? '🟡' : '❌'} {Math.round(current.score * 100)}%
                {current.hint && ' (hint used)'}
              </strong>
              <DiffView diff={current.diff} />
              <div className="row dict-answer">
                <SpeakButton text={item.en} small />
                <span>{item.en}</span>
              </div>
              {item.es && <Es text={item.es} level={level} block />}
              <DiffLegend />
              <button ref={nextRef} className="btn" type="submit">
                {i + 1 >= items.length ? 'See results' : 'Next →'}
              </button>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
