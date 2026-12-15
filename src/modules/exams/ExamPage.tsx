import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { Loading } from '../../components/Loading';
import { QuizRunner } from '../../components/QuizRunner';
import { isLevelId, loadLevel } from '../../content';
import type { Level } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import NotFoundPage from '../../pages/NotFoundPage';
import { reportActivity } from '../rewards/events';
import { writeSceneLevel } from '../scenes/prefs';
import { writeSongLevel } from '../songs/prefs';
import { buildFinalTest, EXAM_SECTION, examStatus, PASS } from './exam';
import './exams.css';

/** /examenes/:levelId/:topicId — one lesson's exam. */
export default function ExamPage() {
  const { levelId, topicId } = useParams();
  const { data, markSection } = useProgress();
  const [level, setLevel] = useState<Level | null>(null);
  const [testing, setTesting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [lastScore, setLastScore] = useState<number | null>(null);

  useEffect(() => {
    if (isLevelId(levelId)) void loadLevel(levelId).then(setLevel);
  }, [levelId]);

  const index = level?.topics.findIndex((t) => t.id === topicId) ?? -1;
  const topic = level && index >= 0 ? level.topics[index] : undefined;
  const status = useMemo(
    () => (level && topic ? examStatus(data, level.id, topic, index, level.topics.length) : null),
    [data, level, topic, index],
  );
  // A new set of questions for every attempt.
  const questions = useMemo(() => (topic ? buildFinalTest(topic) : []), [topic, attempt]);

  if (!isLevelId(levelId)) return <NotFoundPage />;
  if (!level || level.id !== levelId) return <Loading />;
  if (!topic || !status) return <NotFoundPage />;

  const topicKey = `${level.id}/${topic.id}`;
  const lessonLink = (section: string) => `/nivel/${level.id}/${topic.id}/${section}`;

  const onFinish = (score: number) => {
    setLastScore(score);
    if (score >= PASS.test) {
      markSection(topicKey, EXAM_SECTION, score);
      reportActivity('lesson', `${topicKey}/${EXAM_SECTION}`);
    }
  };

  return (
    <div className="exams exam" style={{ ['--level' as string]: level.color }}>
      <nav className="breadcrumb">
        <Link to="/">Home</Link> › <Link to="/examenes">Exams</Link> › Level {level.name} › {topic.title}
      </nav>
      <header className="topic-header">
        <span className="topic-card__emoji" aria-hidden="true">
          {topic.emoji}
        </span>
        <div>
          <p className="eyebrow">Exam · Level {level.name}</p>
          <h1>{topic.title}</h1>
          <p className="muted">
            <Es text={topic.titleEs} level={level.id} /> · {topic.grammarFocus}
          </p>
        </div>
      </header>

      {status.passed && (
        <p className="feedback feedback--ok exam-passed">
          🏅 <strong>Exam passed{status.score !== undefined ? ` with ${status.score}%` : ''}!</strong> You can retake the final test to practise.
        </p>
      )}

      <div className="exam-parts">
        <Part
          icon="🎵"
          title="Song"
          ok={status.songs.passed}
          progress={status.songs.progress}
          rule={`Get ${PASS.song}% or more in one of these songs, at level ${level.name} or higher.`}
          ruleEs={`Saca ${PASS.song}% o más en una de estas canciones, en nivel ${level.name} o superior.`}
          level={level.id}
        >
          <ul className="exam-media">
            {status.songs.items.map(({ song, best }) => (
              <li key={song.id}>
                <span>
                  <strong>{song.title}</strong> <small className="muted">· {song.artist}</small>
                </span>
                <Best value={best} pass={PASS.song} />
                <Link className="btn btn--small" to={`/canciones/${song.id}`} onClick={() => writeSongLevel(level.id)}>
                  ▶ Play
                </Link>
              </li>
            ))}
          </ul>
        </Part>

        <Part
          icon="🎬"
          title="Scene"
          ok={status.scenes.passed}
          progress={status.scenes.progress}
          rule={`Get ${PASS.scene}% or more in one of these scenes, at level ${level.name} or higher.`}
          ruleEs={`Saca ${PASS.scene}% o más en una de estas escenas, en nivel ${level.name} o superior.`}
          level={level.id}
        >
          <ul className="exam-media">
            {status.scenes.items.map(({ scene, best }) => (
              <li key={scene.id}>
                <span>
                  <strong>{scene.show}</strong> <small className="muted">· {scene.title}</small>
                </span>
                <Best value={best} pass={PASS.scene} />
                <Link className="btn btn--small" to={`/escenas/${scene.id}`} onClick={() => writeSceneLevel(level.id)}>
                  ▶ Play
                </Link>
              </li>
            ))}
          </ul>
        </Part>

        <Part
          icon="🎮"
          title="Lesson games"
          ok={status.games.passed}
          progress={status.games.progress}
          rule={`Reach ${PASS.games}% or more in each game of this lesson.`}
          ruleEs={`Llega a ${PASS.games}% o más en cada juego de esta lección.`}
          level={level.id}
        >
          <ul className="exam-media">
            {status.games.items.map((g) => (
              <li key={g.id}>
                <span>
                  <span aria-hidden="true">{g.emoji}</span> <strong>{g.label}</strong>
                </span>
                <Best value={g.best} pass={PASS.games} />
                <Link className="btn btn--small" to={lessonLink(g.id)}>
                  ▶ Play
                </Link>
              </li>
            ))}
          </ul>
        </Part>

        <Part
          icon="🧠"
          title="Vocabulary learned"
          ok={status.vocab.passed}
          progress={status.vocab.progress}
          rule={`Learn at least ${status.vocab.needed} of the ${status.vocab.total} lesson words (${PASS.vocab}%). A word is learned after 2 right answers in a row in the spaced-repetition review.`}
          ruleEs={`Aprende al menos ${status.vocab.needed} de las ${status.vocab.total} palabras (${PASS.vocab}%). Una palabra queda aprendida tras 2 aciertos seguidos en el repaso.`}
          level={level.id}
        >
          <div className="exam-media exam-vocab">
            <strong>
              {status.vocab.learned}/{status.vocab.needed} words
            </strong>
            <Link className="btn btn--small" to={lessonLink('vocabulario')}>
              🔁 Review words
            </Link>
          </div>
        </Part>
      </div>

      <section className={`card exam-final${status.ready ? '' : ' is-locked'}`}>
        <h2 className="section-title">📝 Final test</h2>
        {!status.ready ? (
          <p className="muted">
            🔒 Pass the four parts above to unlock the final test.
            <Es block level={level.id} text="Aprueba las cuatro partes de arriba para desbloquear la prueba final." />
          </p>
        ) : !testing ? (
          <>
            <p>
              {questions.length} questions about this lesson: fill the gap, meanings and grammar. You need {PASS.test}% to pass.
            </p>
            {lastScore !== null && (
              <p className={lastScore >= PASS.test ? 'feedback feedback--ok' : 'feedback feedback--bad'}>
                Last try: {lastScore}% {lastScore >= PASS.test ? '🎉 Passed!' : '— review the lesson and try again.'}
              </p>
            )}
            <button
              type="button"
              className="btn btn--big"
              onClick={() => {
                setAttempt((a) => a + 1);
                setTesting(true);
              }}
            >
              {status.passed || lastScore !== null ? '🔁 Take it again' : '▶ Start the final test'}
            </button>
          </>
        ) : (
          <>
            <QuizRunner key={attempt} title={`Final test: ${topic.title}`} questions={questions} onFinish={onFinish} />
            <button type="button" className="btn btn--ghost" onClick={() => setTesting(false)}>
              ← Back to the exam
            </button>
          </>
        )}
      </section>
    </div>
  );
}

function Part({
  icon,
  title,
  ok,
  progress,
  rule,
  ruleEs,
  level,
  children,
}: {
  icon: string;
  title: string;
  ok: boolean;
  progress: number;
  rule: string;
  ruleEs: string;
  level: string;
  children: ReactNode;
}) {
  return (
    <section className={`card exam-part${ok ? ' is-ok' : ''}`}>
      <header className="exam-part__head">
        <h2>
          <span aria-hidden="true">{icon}</span> {title}
        </h2>
        <span className="exam-part__badge">{ok ? '✓ Passed' : `${progress}%`}</span>
      </header>
      <div className="progress-bar" aria-label={`${title}: ${progress}%`}>
        <span style={{ width: `${progress}%` }} />
      </div>
      <p className="small">{rule}</p>
      <Es block level={level} text={ruleEs} />
      {children}
    </section>
  );
}

function Best({ value, pass }: { value: number; pass: number }) {
  return <span className={`exam-best${value >= pass ? ' is-ok' : ''}`}>{value > 0 ? `best ${value}%` : 'not played'}</span>;
}
