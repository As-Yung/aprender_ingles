import { useEffect } from 'react';
import { Es } from '../../components/Es';
import { SpeakButton } from '../../components/SpeakButton';
import { grammarWordsIn } from '../../content/grammarWords';
import type { Explainer, NoteBlock, Topic } from '../../content/types';
import type { SectionProps } from '../types';

function Block({ block, level }: { block: NoteBlock; level: string }) {
  switch (block.kind) {
    case 'heading':
      return <h3 className="notes__heading">{block.text}</h3>;
    case 'text':
      return <p>{block.text}</p>;
    case 'formula':
      return (
        <div className="formula-box">
          {block.label && <div className="formula-box__label">{block.label}</div>}
          <div className="formula">
            {block.parts.map((p, i) => (
              <span key={i} className="formula__part">
                {p}
              </span>
            ))}
          </div>
        </div>
      );
    case 'table':
      return (
        <div className="table-wrap">
          <table className="notes__table">
            <thead>
              <tr>
                {block.headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'examples':
      return (
        <ul className="notes__examples">
          {block.items.map((e) => (
            <li key={e.en}>
              <span className="en">{e.en}</span> <SpeakButton text={e.en} small />
              <Es text={e.es} level={level} />
            </li>
          ))}
        </ul>
      );
    case 'tip':
      return <div className="callout callout--tip">💡 {block.text}</div>;
    case 'warning':
      return <div className="callout callout--warn">⚠️ {block.text}</div>;
    case 'list':
      return (
        <ul className="notes__list">
          {block.items.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      );
  }
}

/** “Explained simply”: the grammar in plain Spanish, step by step, before the detailed notes. */
function ExplainSimply({ explain, level }: { explain: Explainer; level: string }) {
  return (
    <section className="explain" aria-label="Explained simply">
      <h3 className="explain__title">🧸 Explained simply</h3>
      <p className="explain__idea">
        <strong>The idea: </strong>
        {explain.idea}
      </p>
      <div className="callout callout--tip">🔁 {explain.compare}</div>

      <h4 className="explain__h">🕐 When do I use it?</h4>
      <ul className="notes__list">
        {explain.when.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>

      <h4 className="explain__h">🧱 Build it step by step</h4>
      <ol className="explain__steps">
        {explain.steps.map((st, i) => (
          <li key={i}>
            <span className="explain__tip">{st.tip}</span>
            <span className="en">{st.en}</span> <SpeakButton text={st.en} small />
            <Es text={st.es} level={level} />
          </li>
        ))}
      </ol>

      <h4 className="explain__h">🔎 Examples, explained</h4>
      <ul className="notes__examples">
        {explain.examples.map((e) => (
          <li key={e.en}>
            <span className="en">{e.en}</span> <SpeakButton text={e.en} small />
            <Es text={e.es} level={level} />
            <span className="explain__why">👉 {e.why}</span>
          </li>
        ))}
      </ul>

      <h4 className="explain__h">🚧 Common mistakes</h4>
      <ul className="explain__mistakes">
        {explain.mistakes.map((m) => (
          <li key={m.wrong}>
            <span className="explain__wrong">✘ {m.wrong}</span>
            <span className="explain__right">
              ✔ {m.right} <SpeakButton text={m.right} small />
            </span>
            <span className="explain__why">{m.why}</span>
          </li>
        ))}
      </ul>

      <div className="callout callout--remember">🧠 {explain.remember}</div>
    </section>
  );
}

function GrammarWords({ topic }: { topic: Topic }) {
  const words = grammarWordsIn([
    topic.grammarFocus,
    ...topic.keyPoints,
    ...topic.notes.flatMap((n) =>
      n.kind === 'heading' || n.kind === 'text' || n.kind === 'tip' || n.kind === 'warning'
        ? [n.text]
        : n.kind === 'list'
          ? n.items
          : n.kind === 'formula'
            ? [n.label ?? '', ...n.parts]
            : n.kind === 'table'
              ? [...n.headers, ...n.rows.flat()]
              : [],
    ),
  ]);
  if (!words.length) return null;
  return (
    <details className="grammar-words">
      <summary>📖 Grammar words in these notes, explained ({words.length})</summary>
      <dl>
        {words.map((w) => (
          <div key={w.term} className="grammar-words__item">
            <dt>{w.term}</dt>
            <dd>
              {w.simple} <em>Ej.: {w.example}</em>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** Apuntes tipo cuaderno + resumen final con los puntos clave. */
export default function NotesSection({ level, topic, onComplete }: SectionProps) {
  useEffect(() => {
    const t = window.setTimeout(() => onComplete(), 20_000); // leído ≥ 20 s
    return () => window.clearTimeout(t);
  }, [onComplete]);

  return (
    <div className="notebook">
      <div className="notebook__page">
        <h2 className="notebook__title">
          {topic.emoji} {topic.title}{' '}
          <small>
            — <Es text={topic.titleEs} level={level.id} />
          </small>
        </h2>
        <p className="notebook__focus">
          <span className="highlighter">Focus:</span> {topic.grammarFocus}
        </p>
        <p>{topic.summary}</p>
        {topic.explain && <ExplainSimply explain={topic.explain} level={level.id} />}
        <GrammarWords topic={topic} />
        <h3 className="notes__heading notes__heading--section">📚 Detailed notes</h3>
        {topic.notes.map((b, i) => (
          <Block key={i} block={b} level={level.id} />
        ))}
      </div>
      <aside className="notebook__summary">
        {topic.explain && (
          <p className="notebook__remember">
            <strong>In one line:</strong> {topic.explain.idea}
          </p>
        )}
        <h3>📌 Key points to review</h3>
        <ol>
          {topic.keyPoints.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
        <button className="btn btn--ghost" type="button" onClick={() => window.print()}>
          🖨️ Print notes
        </button>
      </aside>
    </div>
  );
}
