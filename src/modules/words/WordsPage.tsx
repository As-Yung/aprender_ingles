import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SpeakButton } from '../../components/SpeakButton';
import { LEVELS, loadAllLevels } from '../../content';
import type { Level, LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { BOX_INTERVAL_DAYS, LEARNED_BOX } from '../../core/srs/leitner';
import { speak, stopSpeaking } from '../../core/speech/speech';
import { vocabStats } from '../../core/vocab/stats';
import { reportActivity } from '../rewards/events';
import {
  GOALS,
  KIND_INFO,
  PRACTICE_SCOPES,
  PRACTICE_SIZES,
  STATUS_INFO,
  addLearnedToday,
  buildQuestion,
  collectWords,
  getGoal,
  getLearnedToday,
  seenWords,
  isCorrect,
  kindFor,
  pickDue,
  pickNew,
  pickPractice,
  setGoal,
  suggestedLevel,
  wordStatus,
  type PracticeScope,
  type WordEntry,
  type WordQuestion,
  type WordStatus,
} from './logic';
import './words.css';

type QuizMode = 'learn' | 'review' | 'practice';
type View = { kind: 'home' } | { kind: 'learn'; words: WordEntry[] } | { kind: 'review' | 'practice'; words: WordEntry[] };

const SESSION_TITLE: Record<QuizMode, string> = { learn: '📚 Learn new words', review: '🔁 Review', practice: '🎯 Practice' };

/**
 * 🧠 Words: aprende palabras nuevas del temario (A1–C2) en tandas pequeñas y repásalas
 * con repetición espaciada. Todo se guarda en progress.srs (mismas tarjetas que el
 * vocabulario de cada lección), así que el conteo de "aprendidas" sirve para los exámenes.
 */
export default function WordsPage() {
  const { data } = useProgress();
  const [levels, setLevels] = useState<Level[] | null>(null);
  const [view, setView] = useState<View>({ kind: 'home' });
  const location = useLocation();
  // Tapping "Words" in the menu during a session goes back to the start screen.
  useEffect(() => setView({ kind: 'home' }), [location.key]);

  useEffect(() => {
    let cancel = false;
    void loadAllLevels().then((ls) => !cancel && setLevels(ls));
    return () => {
      cancel = true;
    };
  }, []);

  const words = useMemo(() => (levels ? collectWords(levels) : []), [levels]);

  if (!levels) return <p className="muted">Loading words…</p>;
  if (view.kind === 'learn') return <LearnSession key={view.words[0]?.key} words={view.words} pool={words} onExit={() => setView({ kind: 'home' })} />;
  if (view.kind === 'review' || view.kind === 'practice')
    return <QuizSession key={view.words[0]?.key} mode={view.kind} words={view.words} pool={words} onExit={() => setView({ kind: 'home' })} />;
  return (
    <WordsHome
      words={words}
      defaultLevel={suggestedLevel(data.topics)}
      onLearn={(w) => setView({ kind: 'learn', words: w })}
      onReview={(w) => setView({ kind: 'review', words: w })}
      onPractice={(w) => setView({ kind: 'practice', words: w })}
    />
  );
}

// ---------------------------------------------------------------- inicio

function WordsHome({
  words,
  defaultLevel,
  onLearn,
  onReview,
  onPractice,
}: {
  words: WordEntry[];
  defaultLevel: LevelId;
  onLearn: (w: WordEntry[]) => void;
  onReview: (w: WordEntry[]) => void;
  onPractice: (w: WordEntry[]) => void;
}) {
  const { data } = useProgress();
  const [level, setLevel] = useState<LevelId | 'all'>(defaultLevel);
  const [goal, setGoalState] = useState(getGoal);
  const [browse, setBrowse] = useState<LevelId>(defaultLevel);
  const [filter, setFilter] = useState<WordStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const learnedToday = getLearnedToday();
  const stats = vocabStats(data.srs);
  const due = pickDue(words, data.srs, 20);
  const dueAll = pickDue(words, data.srs, Infinity).length;
  const left = Math.max(0, goal - learnedToday);
  const batch = pickNew(words, data.srs, level, Math.min(5, left || 5));
  const goalPct = Math.min(100, Math.round((learnedToday / goal) * 100));
  const [pLevel, setPLevel] = useState<LevelId | 'all'>('all');
  const [pScope, setPScope] = useState<PracticeScope>('all');
  const [pSize, setPSize] = useState<number>(PRACTICE_SIZES[0]);
  const practicePool = seenWords(words, data.srs, pLevel, pScope);

  const shown = words.filter((w) => {
    if (w.levelId !== browse) return false;
    if (filter !== 'all' && wordStatus(data.srs[w.key]) !== filter) return false;
    const q = query.trim().toLowerCase();
    return !q || w.item.term.toLowerCase().includes(q) || w.item.es.toLowerCase().includes(q);
  });

  return (
    <div className="words">
      <section className="words-hero">
        <div>
          <p className="eyebrow">Word bank</p>
          <h1>🧠 Words</h1>
          <p className="muted">
            Learn new words from the course in small batches, then review them right before you forget them. A word counts as{' '}
            <strong>learned</strong> once you remember it in {LEARNED_BOX - 1} spaced reviews in a row.
          </p>
        </div>
        <div className="words-stats">
          <div className="words-stat">
            <strong>✅ {stats.learned}</strong>
            <span>learned</span>
          </div>
          <div className="words-stat">
            <strong>📖 {stats.studied - stats.learned}</strong>
            <span>learning</span>
          </div>
          <div className="words-stat">
            <strong>🏆 {stats.mastered}</strong>
            <span>mastered</span>
          </div>
          <div className="words-stat">
            <strong>🌱 {words.filter((w) => !data.srs[w.key]).length}</strong>
            <span>new to learn</span>
          </div>
        </div>
      </section>

      <div className="words-actions">
        <div className="card words-card">
          <h2>📚 Learn new words</h2>
          <div className="words-goal">
            <div className="words-goal__head">
              <span>
                Today: <strong>{learnedToday}</strong> / {goal} new words {learnedToday >= goal && '🎉'}
              </span>
              <label className="words-goal__pick">
                Daily goal{' '}
                <select
                  className="input input--small"
                  value={goal}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setGoal(n);
                    setGoalState(n);
                  }}
                >
                  {GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="progress-bar">
              <span style={{ width: `${goalPct}%` }} />
            </div>
          </div>
          <div className="row words-levels" role="group" aria-label="Level for new words">
            <LevelChip id="all" label="All" active={level === 'all'} onClick={() => setLevel('all')} />
            {LEVELS.map((l) => (
              <LevelChip key={l.id} id={l.id} label={l.name} color={l.color} active={level === l.id} onClick={() => setLevel(l.id)} />
            ))}
          </div>
          {batch.length ? (
            <>
              <p className="muted small">
                Next up: {batch.map((w) => `${w.item.emoji} ${w.item.term}`).join(' · ')}
              </p>
              <button type="button" className="btn btn--big" onClick={() => onLearn(batch)}>
                ▶️ Learn {batch.length} new words
              </button>
            </>
          ) : (
            <p className="muted">You have started every word in this level. Pick another level or review! 🎉</p>
          )}
        </div>

        <div className="card words-card">
          <h2>🔁 Review</h2>
          {dueAll ? (
            <>
              <p>
                <strong>{dueAll}</strong> {dueAll === 1 ? 'word is' : 'words are'} waiting for review. Missed words come back today; the ones you know
                come back in {BOX_INTERVAL_DAYS[2]}, {BOX_INTERVAL_DAYS[3]}, {BOX_INTERVAL_DAYS[4]} and {BOX_INTERVAL_DAYS[5]} days.
              </p>
              <button type="button" className="btn btn--big btn--ok" onClick={() => onReview(due)}>
                🔁 Review {due.length} words
              </button>
            </>
          ) : (
            <p className="muted">
              {stats.studied ? 'Nothing to review right now. Come back tomorrow, or learn some new words!' : 'Learn your first words and they will show up here for review.'}
            </p>
          )}
          <p className="muted small">
            Words you miss also go to <Link to="/repaso">🐛 Bug Hunt</Link>.
          </p>
        </div>

        <div className="card words-card words-practice">
          <h2>🎯 Practice anytime</h2>
          {stats.studied ? (
            <>
              <p className="muted small">
                Go over words you have already seen, whenever you want, even if they are not due. It does not change your review schedule.
              </p>
              <div className="row words-levels" role="group" aria-label="Level to practice">
                <LevelChip id="all" label="All" active={pLevel === 'all'} onClick={() => setPLevel('all')} />
                {LEVELS.map((l) => (
                  <LevelChip key={l.id} id={l.id} label={l.name} color={l.color} active={pLevel === l.id} onClick={() => setPLevel(l.id)} />
                ))}
              </div>
              <div className="row words-levels" role="group" aria-label="Which words">
                {(Object.keys(PRACTICE_SCOPES) as PracticeScope[]).map((sc) => (
                  <button key={sc} type="button" className={`chip ${pScope === sc ? 'is-selected' : ''}`} onClick={() => setPScope(sc)}>
                    {PRACTICE_SCOPES[sc].emoji} {PRACTICE_SCOPES[sc].label}
                  </button>
                ))}
              </div>
              <label className="words-goal__pick">
                Words per round{' '}
                <select className="input input--small" value={pSize} onChange={(e) => setPSize(Number(e.target.value))}>
                  {PRACTICE_SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {practicePool.length ? (
                <button type="button" className="btn btn--big" onClick={() => onPractice(pickPractice(practicePool, pSize))}>
                  🎯 Practice {Math.min(pSize, practicePool.length)} words
                </button>
              ) : (
                <p className="muted">No seen words match. Try another level or filter.</p>
              )}
            </>
          ) : (
            <p className="muted">Learn your first words and you can practice them here anytime.</p>
          )}
        </div>
      </div>

      <h2 className="section-title">📊 By level</h2>
      <div className="words-levelbars">
        {LEVELS.map((l) => {
          const total = words.filter((w) => w.levelId === l.id).length;
          const s = vocabStats(data.srs, `${l.id}/`);
          const pct = total ? Math.round((s.learned / total) * 100) : 0;
          return (
            <button
              key={l.id}
              type="button"
              className={`words-levelbar ${browse === l.id ? 'is-selected' : ''}`}
              style={{ ['--level' as string]: l.color }}
              onClick={() => setBrowse(l.id)}
            >
              <span className="words-levelbar__name">{l.name}</span>
              <span className="progress-bar">
                <span style={{ width: `${pct}%` }} />
              </span>
              <small>
                {s.learned}/{total} learned
              </small>
            </button>
          );
        })}
      </div>

      <h2 className="section-title">📒 Word list · {LEVELS.find((l) => l.id === browse)?.name}</h2>
      <div className="row words-filter">
        <input
          className="input input--small"
          type="search"
          placeholder="Search a word"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search a word"
          maxLength={60}
        />
        {(['all', 'new', 'learning', 'learned', 'mastered'] as const).map((s) => (
          <button key={s} type="button" className={`chip ${filter === s ? 'is-selected' : ''}`} onClick={() => setFilter(s)}>
            {s === 'all' ? 'All' : `${STATUS_INFO[s].emoji} ${STATUS_INFO[s].label}`}
          </button>
        ))}
      </div>
      {shown.some((w) => data.srs[w.key]) && (
        <button
          type="button"
          className="btn btn--small words-list__practice"
          onClick={() => onPractice(pickPractice(shown.filter((w) => data.srs[w.key]), 20))}
        >
          🎯 Practice these ({Math.min(20, shown.filter((w) => data.srs[w.key]).length)})
        </button>
      )}
      {shown.length ? (
        <ul className="words-list">
          {shown.map((w) => {
            const st = wordStatus(data.srs[w.key]);
            return (
              <li key={w.key} className={`words-item words-item--${st}`}>
                <span className="words-item__emoji" aria-hidden="true">
                  {w.item.emoji}
                </span>
                <span className="words-item__body">
                  <strong>{w.item.term}</strong> <span className="muted">· {w.item.es}</span>
                  <small className="muted">{w.topicTitle}</small>
                </span>
                <span className="words-item__status" title={STATUS_INFO[st].label}>
                  {STATUS_INFO[st].emoji} <span className="words-item__status-label">{STATUS_INFO[st].label}</span>
                </span>
                <SpeakButton text={w.item.term} small label="" />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">No words match.</p>
      )}
    </div>
  );
}

function LevelChip({ label, color, active, onClick }: { id: string; label: string; color?: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`chip ${active ? 'is-selected' : ''}`} style={color ? { borderColor: color } : undefined} onClick={onClick}>
      {label}
    </button>
  );
}

// ---------------------------------------------------------------- aprender

function WordIntro({ word, index, total, onNext }: { word: WordEntry; index: number; total: number; onNext: () => void }) {
  useEffect(() => {
    void speak(word.item.term).catch(() => undefined);
    return () => stopSpeaking();
  }, [word.item.term]);
  return (
    <div className="card words-intro">
      <div className="srs__meta">
        New word {index + 1}/{total} · {word.levelName} · {word.topicTitle}
      </div>
      <span className="words-intro__emoji" aria-hidden="true">
        {word.item.emoji}
      </span>
      <strong className="words-intro__term">{word.item.term}</strong>
      {word.item.ipa && <small className="ipa">/{word.item.ipa}/</small>}
      <div className="row row--tight words-center">
        <SpeakButton text={word.item.term} label="Word" />
        <SpeakButton text={word.item.example} label="Example" />
      </div>
      <p className="words-intro__es" lang="es">
        {word.item.es}
      </p>
      <p className="words-intro__example">
        <em>“{word.item.example}”</em>
      </p>
      <p className="muted small" lang="es">
        {word.item.exampleEs}
      </p>
      <p className="muted small">Say it out loud twice, then continue.</p>
      <button type="button" className="btn btn--big" onClick={onNext}>
        {index + 1 < total ? 'Got it ➜' : 'Got it, quiz me! ➜'}
      </button>
    </div>
  );
}

function LearnSession({ words, pool, onExit }: { words: WordEntry[]; pool: WordEntry[]; onExit: () => void }) {
  const [intro, setIntro] = useState(0);
  if (intro < words.length) {
    return (
      <div className="words">
        <SessionTop onExit={onExit} title="📚 Learn new words" />
        <WordIntro key={words[intro]!.key} word={words[intro]!} index={intro} total={words.length} onNext={() => setIntro((i) => i + 1)} />
      </div>
    );
  }
  return <QuizSession mode="learn" words={words} pool={pool} onExit={onExit} />;
}

// ---------------------------------------------------------------- quiz común

function SessionTop({ title, onExit }: { title: string; onExit: () => void }) {
  return (
    <div className="words-top">
      <button type="button" className="btn btn--ghost btn--small" onClick={onExit}>
        ← Words
      </button>
      <strong>{title}</strong>
    </div>
  );
}

/**
 * Cola de preguntas. Solo el primer intento de cada palabra cuenta para la repetición
 * espaciada; las falladas vuelven al final de la cola (más fáciles) hasta acertarlas.
 */
function QuizSession({ mode, words, pool, onExit }: { mode: QuizMode; words: WordEntry[]; pool: WordEntry[]; onExit: () => void }) {
  const { getCard, reviewWord, recordAnswer } = useProgress();
  const makeQueue = () => words.map((w) => buildQuestion(w, mode === 'learn' ? 'meaning' : kindFor(getCard(w.key)), pool));
  const [queue, setQueue] = useState<WordQuestion[]>(makeQueue);
  const [i, setI] = useState(0);
  const [given, setGiven] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const firstTry = useRef(new Map<string, boolean>());
  const [finished, setFinished] = useState(false);
  const q = queue[i];
  const restart = () => {
    firstTry.current = new Map();
    setI(0);
    setGiven(null);
    setTyped('');
    setFinished(false);
    return makeQueue();
  };

  useEffect(() => {
    if (q?.kind === 'listen' && given === null) void speak(q.word.item.term).catch(() => undefined);
  }, [q, given]);

  useEffect(() => {
    if (!finished) return;
    if (mode === 'learn') addLearnedToday(words.length);
    reportActivity('review');
  }, [finished, mode, words.length]);

  if (finished || !q) {
    const right = [...firstTry.current.values()].filter(Boolean).length;
    const pct = words.length ? Math.round((right / words.length) * 100) : 0;
    return (
      <div className="words">
        <SessionTop onExit={onExit} title={SESSION_TITLE[mode]} />
        <div className="card center words-done">
          <p className="big">{pct >= 80 ? '🎉' : '💪'}</p>
          <div className="quiz-result__score">{pct}%</div>
          <p>
            {right} of {words.length} right on the first try.
          </p>
          <p className="muted">
            {mode === 'learn'
              ? 'These words are now in your review deck. The ones you knew come back tomorrow; the ones you missed, later today.'
              : mode === 'review'
                ? 'Great! Each word you knew moves up a box and comes back later. Missed ones start again.'
                : 'Nice practice! Your review schedule did not change. Missed words also went to Bug Hunt.'}
          </p>
          <div className="row words-center">
            {words.map((w) => (
              <span key={w.key} className={`chip chip--static ${firstTry.current.get(w.key) ? '' : 'words-chip--miss'}`}>
                {firstTry.current.get(w.key) ? '✅' : '🔁'} {w.item.emoji} {w.item.term}
              </span>
            ))}
          </div>
          <div className="row words-center">
            {mode === 'practice' && (
              <button type="button" className="btn btn--big btn--ok" onClick={() => setQueue(restart())}>
                🔁 Practice again
              </button>
            )}
            <button type="button" className="btn btn--big" onClick={onExit}>
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answer = (value: string) => {
    if (given !== null) return;
    const ok = isCorrect(q, value);
    setGiven(value);
    if (!firstTry.current.has(q.word.key)) {
      firstTry.current.set(q.word.key, ok);
      // Free practice doesn't move SRS boxes (no cramming), but misses still feed Bug Hunt.
      if (mode === 'practice') recordAnswer(q.word.key, ok);
      else reviewWord(q.word.key, ok);
    }
    if (!ok) setQueue((qs) => [...qs, buildQuestion(q.word, 'meaning', pool)]);
    void speak(q.word.item.term).catch(() => undefined);
  };
  const next = () => {
    setGiven(null);
    setTyped('');
    if (i + 1 >= queue.length) setFinished(true);
    else setI(i + 1);
  };
  const ok = given !== null && isCorrect(q, given);
  const info = KIND_INFO[q.kind];

  return (
    <div className="words">
      <SessionTop onExit={onExit} title={mode === 'learn' ? '📚 Quick check' : SESSION_TITLE[mode]} />
      <div className="progress-bar">
        <span style={{ width: `${Math.round((i / queue.length) * 100)}%` }} />
      </div>
      <div className="card words-quiz">
        <div className="srs__meta">
          {info.emoji} {info.label} · {i + 1}/{queue.length}
        </div>
        <div className="words-quiz__prompt">
          {q.kind === 'meaning' && (
            <>
              <span className="words-intro__emoji" aria-hidden="true">
                {q.word.item.emoji}
              </span>
              <strong className="words-intro__term">{q.word.item.term}</strong>
              <SpeakButton text={q.word.item.term} small />
            </>
          )}
          {(q.kind === 'english' || q.kind === 'type') && (
            <>
              <span className="words-intro__emoji" aria-hidden="true">
                {q.word.item.emoji}
              </span>
              <strong className="words-intro__term" lang="es">
                “{q.word.item.es}”
              </strong>
            </>
          )}
          {q.kind === 'listen' && (
            <button type="button" className="btn btn--big" onClick={() => void speak(q.word.item.term).catch(() => undefined)}>
              🔊 Play again
            </button>
          )}
        </div>
        {q.kind === 'type' ? (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) answer(typed);
            }}
          >
            <input
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Type the word in English"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={80}
              disabled={given !== null}
              aria-label="Answer"
              autoFocus
            />
            <button className="btn" type="submit" disabled={given !== null}>
              Check
            </button>
          </form>
        ) : (
          <div className="quiz__options">
            {q.options.map((o) => (
              <button
                key={o}
                type="button"
                className={`quiz__option ${given !== null && o === q.answer ? 'is-correct' : ''} ${given === o && o !== q.answer ? 'is-wrong' : ''}`}
                disabled={given !== null}
                onClick={() => answer(o)}
                lang={q.kind === 'meaning' ? 'es' : 'en'}
              >
                {o}
              </button>
            ))}
          </div>
        )}
        {given !== null && (
          <div className={ok ? 'feedback feedback--ok' : 'feedback feedback--bad'} role="status">
            <strong>
              {ok ? 'Correct!' : 'Not quite.'} {q.word.item.emoji} {q.word.item.term} = {q.word.item.es}
            </strong>
            <p>
              <em>{q.word.item.example}</em>
            </p>
            {!ok && <p className="muted small">It will come back at the end of this round.</p>}
            <button className="btn" type="button" onClick={next} autoFocus>
              Next ➜
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
