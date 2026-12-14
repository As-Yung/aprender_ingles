import { Es } from '../../components/Es';
import { TIERS } from '../songs/difficulty';
import { WEIGHTS, sceneGenreInfo, type SceneDifficulty, type SceneDifficultyParts, type SceneGenre, type SceneStats } from './difficulty';

export function SceneTierBadge({ d }: { d: SceneDifficulty }) {
  const t = TIERS[d.tier];
  return (
    <span className={`sg-tier sg-tier--${d.tier}`} title={`Difficulty ${d.score}/100 · good from ${d.level.toUpperCase()}`}>
      {t.emoji} {t.label} · {d.score}
    </span>
  );
}

export const PARTS: { key: keyof SceneDifficultyParts; label: string; es: string }[] = [
  { key: 'speed', label: 'Speed', es: 'Velocidad: palabras por segundo' },
  { key: 'vocabulary', label: 'Vocabulary', es: 'Vocabulario poco común' },
  { key: 'slang', label: 'Slang & idioms', es: 'Jerga, modismos y phrasal verbs' },
  { key: 'accent', label: 'Accent', es: 'Acento (británico, sureño, escocés…)' },
  { key: 'overlap', label: 'Overlap & noise', es: 'Gente hablando a la vez, ruido o música' },
  { key: 'genre', label: 'Genre', es: 'Tipo de escena (animación → suspenso)' },
];

/** Six small bars that explain WHY a scene is easy or hard. */
export function SceneBars({ d, compact }: { d: SceneDifficulty; compact?: boolean }) {
  return (
    <div className={`sg-bars${compact ? ' sg-bars--compact' : ''}`}>
      {PARTS.map((p) => (
        <div key={p.key} className="sg-bar" title={`${p.label}: ${Math.round(d.parts[p.key] * 100)}/100 (weight ${Math.round(WEIGHTS[p.key] * 100)}%)`}>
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

/** Plain-English reasons, e.g. "Slow and clear", "British accent", "People talk over each other". */
export function sceneReasons(stats: SceneStats, d: SceneDifficulty, accentName?: string): string[] {
  const out: string[] = [`${stats.wps.toFixed(1)} words/s`];
  if (d.parts.speed < 0.25 && d.parts.accent < 0.3) out.push('Slow and clear');
  else if (d.parts.speed >= 0.65) out.push('Very fast talking');
  if (d.parts.accent >= 0.3) out.push(accentName ? `${accentName} accent` : 'Strong accent');
  if (d.parts.overlap >= 0.5) out.push('People talk over each other');
  if (d.parts.vocabulary >= 0.6) out.push('Uncommon words');
  else if (d.parts.vocabulary < 0.2) out.push('Everyday words');
  if (d.parts.slang >= 0.5) out.push('Slang & idioms');
  return out.slice(0, 4);
}

export function SceneGenreChip({ genre }: { genre: SceneGenre }) {
  const g = sceneGenreInfo(genre);
  return (
    <span className="sg-chip">
      {g.emoji} {g.label}
    </span>
  );
}
