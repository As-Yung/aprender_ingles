import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Es } from '../../components/Es';
import { Loading } from '../../components/Loading';
import { loadAllLevels } from '../../content';
import type { Level } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { examStatus, partsDone, PASS, type ExamStatus } from './exam';
import './exams.css';

/** /examenes: every lesson's exam, grouped by level. */
export default function ExamsPage() {
  const { data } = useProgress();
  const [levels, setLevels] = useState<Level[] | null>(null);
  useEffect(() => {
    void loadAllLevels().then(setLevels);
  }, []);

  const statuses = useMemo(() => {
    const m = new Map<string, ExamStatus>();
    for (const lv of levels ?? []) {
      lv.topics.forEach((t, i) => m.set(`${lv.id}/${t.id}`, examStatus(data, lv.id, t, i, lv.topics.length)));
    }
    return m;
  }, [levels, data]);

  if (!levels) return <Loading />;
  const all = [...statuses.values()];
  const passed = all.filter((s) => s.passed).length;
  const ready = all.filter((s) => s.ready && !s.passed).length;

  return (
    <div className="exams">
      <nav className="breadcrumb">
        <Link to="/">Home</Link> › Exams
      </nav>
      <section className="hero hero--compact">
        <p className="eyebrow">Prove what you learned</p>
        <h1>📝 Lesson exams</h1>
        <p>
          Every lesson has an exam. To pass it you need a song ≥ {PASS.song}%, a scene ≥ {PASS.scene}%, the lesson games ≥ {PASS.games}%, and{' '}
          {PASS.vocab}% of the lesson words learned. Then the final test opens: pass it with {PASS.test}% or more.
        </p>
        <Es
          block
          level="a1"
          text={`Cada lección tiene un examen: una canción ≥ ${PASS.song}%, una escena ≥ ${PASS.scene}%, los juegos de la lección ≥ ${PASS.games}% y el ${PASS.vocab}% del vocabulario aprendido. Después se abre la prueba final (≥ ${PASS.test}%).`}
        />
        <div className="stats">
          <div className="stat">
            <strong>🏅 {passed}</strong>
            <span>passed</span>
          </div>
          <div className="stat">
            <strong>🔓 {ready}</strong>
            <span>ready for the final test</span>
          </div>
          <div className="stat">
            <strong>📚 {all.length}</strong>
            <span>exams</span>
          </div>
        </div>
      </section>

      {levels.map((lv) => {
        const done = lv.topics.filter((t) => statuses.get(`${lv.id}/${t.id}`)?.passed).length;
        return (
          <section key={lv.id} className="exam-level" style={{ ['--level' as string]: lv.color }}>
            <h2 className="section-title">
              <span className="level-card__badge">{lv.name}</span> {lv.label}
              <small className="muted">
                {' '}
                · {done}/{lv.topics.length} passed
              </small>
            </h2>
            <ul className="exam-list">
              {lv.topics.map((t) => {
                const s = statuses.get(`${lv.id}/${t.id}`)!;
                return (
                  <li key={t.id}>
                    <Link to={`/examenes/${lv.id}/${t.id}`} className={`exam-row${s.passed ? ' is-passed' : s.ready ? ' is-ready' : ''}`}>
                      <span className="exam-row__emoji" aria-hidden="true">
                        {t.emoji}
                      </span>
                      <span className="exam-row__body">
                        <strong>{t.title}</strong>
                        <span className="exam-chips" aria-label={`${partsDone(s)} of 5 parts done`}>
                          <Chip ok={s.songs.passed} icon="🎵" label="Song" />
                          <Chip ok={s.scenes.passed} icon="🎬" label="Scene" />
                          <Chip ok={s.games.passed} icon="🎮" label="Games" />
                          <Chip ok={s.vocab.passed} icon="🧠" label={`${s.vocab.learned}/${s.vocab.needed} words`} />
                          <Chip ok={s.passed} icon="📝" label="Final test" />
                        </span>
                      </span>
                      <span className="exam-row__status">
                        {s.passed ? `🏅 ${s.score ?? ''}%` : s.ready ? '🔓 Take the test' : `${partsDone(s)}/5`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Chip({ ok, icon, label }: { ok: boolean; icon: string; label: string }) {
  return (
    <span className={`exam-chip${ok ? ' is-ok' : ''}`}>
      <span aria-hidden="true">{icon}</span> {label} {ok ? '✓' : ''}
    </span>
  );
}
