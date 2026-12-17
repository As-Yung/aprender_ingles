import { useMemo } from 'react';
import { Es } from '../../components/Es';
import { SpeakButton } from '../../components/SpeakButton';
import type { NoteBlock, VocabItem } from '../../content/types';
import type { SectionProps } from '../types';

const PALETTE = ['#fde68a', '#bfdbfe', '#fbcfe8', '#bbf7d0', '#ddd6fe', '#fed7aa', '#a5f3fc'];

/** Tarjetas visuales tipo infografía: un bloque por categoría + tarjeta de repaso + fórmula. */
export default function VisualCardsSection({ level, topic, onComplete }: SectionProps) {
  const groups = useMemo(() => {
    const map = new Map<string, VocabItem[]>();
    topic.vocabulary.forEach((v) => map.set(v.category, [...(map.get(v.category) ?? []), v]));
    return [...map.entries()];
  }, [topic]);
  const formulas = topic.notes.filter((n): n is Extract<NoteBlock, { kind: 'formula' }> => n.kind === 'formula');

  return (
    <div>
      <div className="section-toolbar">
        <p className="muted">Save or print these cards to review. Tap 🔊 to listen.</p>
        <button
          className="btn btn--ghost"
          type="button"
          onClick={() => {
            onComplete();
            window.print();
          }}
        >
          🖨️ Print / PDF
        </button>
      </div>

      <div className="vcard-grid">
        {groups.map(([category, items], gi) => (
          <article key={category} className="vcard" style={{ background: PALETTE[gi % PALETTE.length] }}>
            <header className="vcard__header">
              <span className="vcard__level" style={{ background: level.color }}>
                {level.name}
              </span>
              <h3>{category}</h3>
            </header>
            <ul className="vcard__items">
              {items.map((v) => (
                <li key={v.term}>
                  <span className="vcard__emoji" aria-hidden="true">
                    {v.emoji}
                  </span>
                  <span className="vcard__term">
                    <strong>{v.term}</strong>
                    {v.ipa && <small className="ipa">/{v.ipa}/</small>}
                    <Es text={v.es} level={level.id} className="vcard__es" />
                    <small className="vcard__ex">“{v.example}”</small>
                  </span>
                  <SpeakButton text={v.term} small />
                </li>
              ))}
            </ul>
          </article>
        ))}

        {formulas.map((f, i) => (
          <article key={`f${i}`} className="vcard vcard--formula">
            <header className="vcard__header">
              <span className="vcard__level" style={{ background: level.color }}>
                {level.name}
              </span>
              <h3>{f.label ?? 'Structure'}</h3>
            </header>
            <div className="formula">
              {f.parts.map((p, j) => (
                <span key={j} className="formula__part">
                  {p}
                </span>
              ))}
            </div>
          </article>
        ))}

        {topic.explain && (
          <article className="vcard vcard--simple">
            <header className="vcard__header">
              <span className="vcard__level" style={{ background: level.color }}>
                {level.name}
              </span>
              <h3>🧸 In simple words</h3>
            </header>
            <p>{topic.explain.idea}</p>
            <p className="vcard__ex">
              ✔ {topic.explain.steps[topic.explain.steps.length - 1]?.en}
            </p>
            <p>
              <strong>🧠 {topic.explain.remember}</strong>
            </p>
          </article>
        )}

        <article className="vcard vcard--review">
          <header className="vcard__header">
            <span className="vcard__level" style={{ background: level.color }}>
              {level.name}
            </span>
            <h3>
              {topic.emoji} Recap: {topic.title}
            </h3>
          </header>
          <ol className="vcard__points">
            {topic.keyPoints.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </article>
      </div>
    </div>
  );
}
