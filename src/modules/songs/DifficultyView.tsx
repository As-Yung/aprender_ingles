import { Es } from '../../components/Es';
import { TIERS, genreInfo, type Difficulty, type Genre, type LyricStats } from './difficulty';

export function TierBadge({ d }: { d: Difficulty }) {
  const t = TIERS[d.tier];
  return (
    <span className={`sg-tier sg-tier--${d.tier}`} title={`Difficulty ${d.score}/100 · good from ${d.level.toUpperCase()}`}>
      {t.emoji} {t.label} · {d.score}
    </span>
  );
}

const PARTS: { key: keyof Difficulty['parts']; label: string; es: string }[] = [
  { key: 'speed', label: 'Speed', es: 'Velocidad: palabras por segundo' },
  { key: 'vocabulary', label: 'Vocabulary', es: 'Vocabulario poco común' },
  { key: 'slang', label: 'Slang', es: 'Jerga y formas informales (gonna, ain’t…)' },
  { key: 'delivery', label: 'Delivery', es: 'Estilo y claridad de la voz (balada → rap)' },
];

/** Four small bars that explain WHY a song is easy or hard. */
export function DifficultyBars({ d, compact }: { d: Difficulty; compact?: boolean }) {
  return (
    <div className={`sg-bars${compact ? ' sg-bars--compact' : ''}`}>
      {PARTS.map((p) => (
        <div key={p.key} className="sg-bar" title={`${p.label}: ${Math.round(d.parts[p.key] * 100)}/100`}>
          <span className="sg-bar__label">{p.label}</span>
          <span className="sg-bar__track" aria-hidden="true">
            <span className="sg-bar__fill" style={{ width: `${Math.max(4, d.parts[p.key] * 100)}%` }} />
          </span>
          {!compact && <Es text={p.es} />}
        </div>
      ))}
    </div>
  );
}

/** Plain-English reasons, e.g. "Slow and clear", "Fast rap", "Lots of slang". */
export function reasons(stats: LyricStats, genre: Genre, d: Difficulty): string[] {
  const out: string[] = [];
  out.push(`${stats.wps.toFixed(1)} words/s`);
  if (stats.wps < 1.6 && d.parts.delivery < 0.3) out.push('Slow and clear');
  else if (stats.wps >= 3) out.push(genre === 'rap' || genre === 'hiphop' ? 'Fast rap' : 'Very fast');
  else if (stats.peakWps >= 4) out.push('Fast parts');
  if (d.parts.vocabulary >= 0.6) out.push('Uncommon words');
  else if (d.parts.vocabulary < 0.2) out.push('Everyday words');
  if (d.parts.slang >= 0.6) out.push('Lots of slang');
  if (stats.uniqueRatio < 0.2) out.push('Very repetitive');
  if (d.parts.delivery >= 0.6 && genre !== 'rap' && genre !== 'hiphop') out.push('Hard-to-hear voice');
  return out.slice(0, 4);
}

export function GenreChip({ genre }: { genre: Genre }) {
  const g = genreInfo(genre);
  return (
    <span className="sg-chip">
      {g.emoji} {g.label}
    </span>
  );
}
