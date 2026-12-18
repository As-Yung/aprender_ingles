import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { speak, stopSpeaking } from '../../core/speech/speech';
import { PLACEMENT_LEVELS } from './bank';
import { buildResult, drawStage, nextStage, passedAll, STAGE_PASS, STAGE_SIZE, stagePassed, type PlacementResult, type ShownQuestion, type StageScore } from './placement';
import './placement.css';

type Phase = 'intro' | 'test' | 'result';
interface Answer {
  q: ShownQuestion;
  /** null = "I don't know". */
  picked: string | null;
}

const meta = (id: LevelId) => LEVELS.find((l) => l.id === id)!;
const fmtDate = (at: number) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** /prueba-nivel: short adaptive test that places the learner at A1–C2. Can be retaken any time. */
export default function PlacementPage() {
  const { data, recordPlacement } = useProgress();
  const saved = data.placement;
  const [phase, setPhase] = useState<Phase>('intro');
  const [stage, setStage] = useState<{ level: LevelId; questions: ShownQuestion[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [stageAnswers, setStageAnswers] = useState<Answer[]>([]);
  const [stages, setStages] = useState<StageScore[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [result, setResult] = useState<PlacementResult | null>(null);

  useEffect(() => () => stopSpeaking(), []);

  const start = () => {
    setStages([]);
    setAnswers([]);
    setStageAnswers([]);
    setIndex(0);
    setResult(null);
    setStage({ level: PLACEMENT_LEVELS[0]!, questions: drawStage(PLACEMENT_LEVELS[0]!) });
    setPhase('test');
  };

  const answer = (picked: string | null) => {
    if (!stage) return;
    stopSpeaking();
    const q = stage.questions[index]!;
    const done = [...stageAnswers, { q, picked }];
    if (index + 1 < stage.questions.length) {
      setStageAnswers(done);
      setIndex(index + 1);
      return;
    }
    const score: StageScore = { level: stage.level, right: done.filter((a) => a.picked === a.q.correct).length, total: done.length };
    const allStages = [...stages, score];
    const all = [...answers, ...done];
    setStages(allStages);
    setAnswers(all);
    setStageAnswers([]);
    setIndex(0);
    const next = nextStage(allStages);
    if (next) {
      setStage({ level: next, questions: drawStage(next) });
      return;
    }
    const res = buildResult(allStages, saved);
    setResult(res);
    recordPlacement(res);
    setStage(null);
    setPhase('result');
    window.scrollTo?.({ top: 0 });
  };

  return (
    <div className="placement">
      <nav className="breadcrumb">
        <Link to="/">Home</Link> › Level test
      </nav>
      {phase === 'intro' && <Intro saved={saved} onStart={start} />}
      {phase === 'test' && stage && (
        <TestStep key={`${stage.level}-${index}`} level={stage.level} q={stage.questions[index]!} index={index} stagesDone={stages.length} onAnswer={answer} onQuit={() => setPhase('intro')} />
      )}
      {phase === 'result' && result && <Result result={result} answers={answers} onRetake={start} />}
    </div>
  );
}

function Intro({ saved, onStart }: { saved: PlacementResult | undefined; onStart: () => void }) {
  return (
    <>
      <section className="hero hero--compact">
        <p className="eyebrow">Find your level</p>
        <h1>🎯 English level test</h1>
        <p>
          A short test that tells you your level, from A1 to C2, so you start in the right place instead of from zero. It goes up one level at a time
          with {STAGE_SIZE} questions each (grammar, vocabulary, reading and listening) and stops when it finds your level. It takes about 3 to 10 minutes.
        </p>
        <Es
          block
          level="a1"
          text={`Una prueba corta que te dice tu nivel (de A1 a C2) para que empieces en el lugar correcto. Sube de nivel en nivel con ${STAGE_SIZE} preguntas cada uno (gramática, vocabulario, lectura y audio) y se detiene cuando encuentra tu nivel. Si no sabes una respuesta, pulsa "I don't know": así el resultado es más exacto. Puedes repetirla cuando quieras.`}
        />
        <ul className="placement-tips">
          <li>🎧 Turn on the sound: some questions are audio.</li>
          <li>🤷 Don't guess. Tap "I don't know" when you aren't sure: the result will be more accurate.</li>
          <li>🔁 Take it again whenever you want to check your progress.</li>
        </ul>
        <button type="button" className="btn btn--big" onClick={onStart}>
          {saved ? 'Take the test again' : 'Start the test'}
        </button>
      </section>
      {saved && <History saved={saved} />}
    </>
  );
}

function History({ saved }: { saved: PlacementResult }) {
  const m = meta(saved.level);
  return (
    <section className="card placement-last" style={{ ['--level' as string]: m.color }}>
      <h2 className="section-title">Your last result</h2>
      <p>
        <span className="level-card__badge">{m.name}</span> <strong>{m.label}</strong> · {fmtDate(saved.at)} · {saved.pct}% right
      </p>
      <Link className="btn btn--small" to={`/nivel/${saved.level}`}>
        Go to level {m.name}
      </Link>
      {saved.history.length > 1 && (
        <>
          <h3>All attempts</h3>
          <ol className="placement-history">
            {saved.history.map((h) => (
              <li key={h.at} style={{ ['--level' as string]: meta(h.level).color }}>
                <span className="level-card__badge">{meta(h.level).name}</span> {fmtDate(h.at)} · {h.pct}%
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function TestStep(props: {
  level: LevelId;
  q: ShownQuestion;
  index: number;
  stagesDone: number;
  onAnswer: (picked: string | null) => void;
  onQuit: () => void;
}) {
  const { level, q, index, stagesDone, onAnswer, onQuit } = props;
  const m = meta(level);
  const [played, setPlayed] = useState(false);
  const play = () => {
    if (!q.audio) return;
    setPlayed(true);
    void speak(q.audio, { rate: level === 'a1' || level === 'a2' ? 0.85 : 1 });
  };
  useEffect(() => {
    if (q.audio) play();
  }, [q.id]);

  return (
    <section className="card placement-q" style={{ ['--level' as string]: m.color }}>
      <div className="placement-q__meta">
        <span className="level-card__badge">{m.name}</span>
        <span>
          Level {stagesDone + 1} of up to {PLACEMENT_LEVELS.length} · Question {index + 1} of {STAGE_SIZE}
        </span>
        <button type="button" className="btn btn--ghost btn--small" onClick={onQuit}>
          Quit
        </button>
      </div>
      <div className="placement-steps" aria-hidden="true">
        {PLACEMENT_LEVELS.map((lv, i) => (
          <span key={lv} className={i < stagesDone ? 'is-done' : lv === level ? 'is-current' : ''} />
        ))}
      </div>
      {q.passage && <blockquote className="placement-q__passage">{q.passage}</blockquote>}
      {q.audio && (
        <button type="button" className="btn placement-q__play" onClick={play}>
          🔊 {played ? 'Play again' : 'Play audio'}
        </button>
      )}
      <p className="quiz__prompt">{q.prompt}</p>
      <div className="quiz__options">
        {q.shown.map((opt) => (
          <button key={opt} type="button" className="quiz__option" onClick={() => onAnswer(opt)}>
            {opt}
          </button>
        ))}
      </div>
      <button type="button" className="btn btn--ghost placement-q__idk" onClick={() => onAnswer(null)}>
        🤷 I don't know
      </button>
    </section>
  );
}

function Result({ result, answers, onRetake }: { result: PlacementResult; answers: Answer[]; onRetake: () => void }) {
  const m = meta(result.level);
  const top = passedAll(result.stages);
  const wrong = useMemo(() => answers.filter((a) => a.picked !== a.q.correct), [answers]);
  const levelEs = top
    ? `¡Excelente! Superaste todos los niveles. Tu nivel es ${m.name}: puedes repasar los temas de ${m.name} o el nivel que quieras.`
    : `Tu nivel para estudiar es ${m.name} (${m.label}). Ya dominas los niveles anteriores, así que puedes empezar directamente aquí.`;

  return (
    <>
      <section className="hero hero--compact placement-result" style={{ ['--level' as string]: m.color }}>
        <p className="eyebrow">Your level</p>
        <div className="placement-result__badge">{m.name}</div>
        <h1>{m.label}</h1>
        <p>
          {top
            ? `Impressive: you passed every level up to ${m.name}. Explore any topic you like or keep sharpening your C2 skills.`
            : result.level === 'a1'
              ? 'A1 is the right place to start. You will build a solid base step by step.'
              : `You already handle the levels below ${m.name}. Start here: ${m.description}`}
        </p>
        <Es block level="a1" text={levelEs} />
        <div className="placement-actions">
          <Link className="btn btn--big" to={`/nivel/${result.level}`}>
            Start level {m.name} ➜
          </Link>
          <button type="button" className="btn btn--ghost" onClick={onRetake}>
            Take the test again
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">Score by level</h2>
        <ul className="placement-stages">
          {result.stages.map((s) => (
            <li key={s.level} className={stagePassed(s) ? 'is-passed' : 'is-failed'} style={{ ['--level' as string]: meta(s.level).color }}>
              <span className="level-card__badge">{meta(s.level).name}</span>
              <span className="progress-bar">
                <span style={{ width: `${(s.right / s.total) * 100}%`, background: meta(s.level).color }} />
              </span>
              <span>
                {s.right}/{s.total} {stagePassed(s) ? '✅' : '❌'}
              </span>
            </li>
          ))}
        </ul>
        <p className="muted">
          You pass a level with {STAGE_PASS} of {STAGE_SIZE} right. Overall: {result.pct}% right.
        </p>
      </section>

      {wrong.length > 0 && (
        <section className="card">
          <h2 className="section-title">Review your mistakes</h2>
          <ol className="placement-review">
            {wrong.map(({ q, picked }) => (
              <li key={q.id}>
                <span className="level-card__badge" style={{ background: meta(q.level).color }}>
                  {meta(q.level).name}
                </span>{' '}
                {q.passage && <em className="placement-review__ctx">“{q.passage}” </em>}
                {q.audio && <em className="placement-review__ctx">🔊 “{q.audio}” </em>}
                <strong>{q.prompt.replace('Listen and choose the right answer. ', '')}</strong>
                <div>
                  {picked === null ? <span className="muted">You said "I don't know".</span> : <span className="placement-review__bad">✗ {picked}</span>}{' '}
                  <span className="placement-review__ok">✓ {q.correct}</span>
                </div>
                <p className="es" lang="es">
                  {q.es}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {result.history.length > 1 && <History saved={result} />}
    </>
  );
}
