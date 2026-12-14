import { useEffect, useMemo, useState } from 'react';
import '../../styles/game-banner.css';
import { Link, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { TIERS, type Tier } from '../songs/difficulty';
import '../songs/songs.css';
import { sceneMyBests, useOnlineClient, type SceneBest } from './api';
import { SCENES, fitsLevel, sceneDifficulty, sceneStats } from './catalog';
import { SCENE_GENRES, WEIGHTS, type SceneGenre } from './difficulty';
import { SCENE_RULES } from './gaps';
import { readSceneLevel, writeSceneLevel } from './prefs';
import { SceneLeaderboard } from './SceneLeaderboard';
import { PARTS, SceneBars, SceneGenreChip, SceneTierBadge, sceneReasons } from './SceneView';
import './scenes.css';

type Tab = 'scenes' | 'ranking' | 'how';
type Sort = 'easy' | 'hard' | 'speed';

/** 🎬 Scene Practice: vocabulary and real phrases from short official TV & movie clips. */
export default function ScenesPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'ranking' ? 'ranking' : params.get('tab') === 'how' ? 'how' : 'scenes';
  const setTab = (t: Tab) => setParams(t === 'scenes' ? {} : { tab: t }, { replace: true });
  const [level, setLevelState] = useState<LevelId>(readSceneLevel);
  const setLevel = (l: LevelId) => {
    writeSceneLevel(l);
    setLevelState(l);
  };

  return (
    <div className="sg sc">
      <section className="hero sg-hero">
        <p className="eyebrow">Listening practice</p>
        <h1>🎬 Scene Practice</h1>
        <p className="hero__lead">
          Watch a short scene from a real TV series or movie and fill in the missing words. Then learn the useful phrases people actually say. Scenes are
          rated by speed, vocabulary, slang, accent and how much people talk over each other.
        </p>
        <Es
          block
          text="Mira una escena corta de una serie o película real y completa las palabras que faltan. Luego aprende las frases útiles que se dicen. Cada escena tiene una dificultad según la velocidad, el vocabulario, la jerga, el acento y si hablan varios a la vez."
        />
        <Link to="/pvp?mode=scene" className="game-banner game-banner--duel pvp-banner">
          <span className="game-banner__emoji" aria-hidden="true">
            ⚔️
          </span>
          <span>
            <strong>Ranked PvP · play against a real rival</strong>
            <small>Same scene, same gaps, at the same time. Win to climb from Bronze to Master.</small>
          </span>
        </Link>
        <div className="sg-levels" role="radiogroup" aria-label="Your English level">
          {LEVELS.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={level === l.id} className={`sg-level${level === l.id ? ' on' : ''}`} onClick={() => setLevel(l.id)}>
              <b>{l.name}</b>
              <small>{SCENE_RULES[l.id].mode === 'choice' ? 'pick the word' : SCENE_RULES[l.id].hint ? 'type it (hint)' : 'type it'}</small>
            </button>
          ))}
        </div>
      </section>

      <div className="tabs sg-tabs" role="tablist">
        {(
          [
            ['scenes', '🎬 Scenes'],
            ['ranking', '🏆 Leaderboard'],
            ['how', '📏 How difficulty works'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
        <Link to="/pvp?mode=scene" className="tab">
          ⚔️ PvP battles
        </Link>
      </div>

      {tab === 'scenes' && <Catalog level={level} />}
      {tab === 'ranking' && <SceneLeaderboard level={level} onLevel={setLevel} />}
      {tab === 'how' && <HowItWorks />}
    </div>
  );
}

function Catalog({ level }: { level: LevelId }) {
  const client = useOnlineClient();
  const [genre, setGenre] = useState<SceneGenre | 'all'>('all');
  const [tier, setTier] = useState<Tier | 'all'>('all');
  const [kind, setKind] = useState<'all' | 'series' | 'movie'>('all');
  const [onlyFit, setOnlyFit] = useState(false);
  const [onlyTech, setOnlyTech] = useState(false);
  const [sort, setSort] = useState<Sort>('easy');
  const [query, setQuery] = useState('');
  const [bests, setBests] = useState<SceneBest[]>([]);

  useEffect(() => {
    if (!client) return;
    let off = false;
    sceneMyBests(client)
      .then((b) => !off && setBests(b))
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [client]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCENES.filter((s) => {
      const d = sceneDifficulty(s);
      return (
        (genre === 'all' || s.genre === genre) &&
        (tier === 'all' || d.tier === tier) &&
        (kind === 'all' || s.kind === kind) &&
        (!onlyFit || fitsLevel(s, level)) &&
        (!onlyTech || s.tech) &&
        (!q || `${s.show} ${s.title}`.toLowerCase().includes(q))
      );
    }).sort((a, b) =>
      sort === 'speed'
        ? sceneStats(b).wps - sceneStats(a).wps
        : sort === 'hard'
          ? sceneDifficulty(b).score - sceneDifficulty(a).score
          : sceneDifficulty(a).score - sceneDifficulty(b).score,
    );
  }, [genre, tier, kind, onlyFit, onlyTech, sort, query, level]);

  return (
    <section aria-label="Scene list">
      <div className="sg-filters">
        <div className="sg-chips" role="group" aria-label="Genre">
          <button type="button" className={`sg-filter${genre === 'all' ? ' on' : ''}`} onClick={() => setGenre('all')}>
            All genres
          </button>
          {SCENE_GENRES.map((g) => (
            <button key={g.id} type="button" className={`sg-filter${genre === g.id ? ' on' : ''}`} onClick={() => setGenre(g.id)} title={g.es}>
              {g.emoji} {g.label}
            </button>
          ))}
        </div>
        <div className="sg-chips" role="group" aria-label="Difficulty">
          <button type="button" className={`sg-filter${tier === 'all' ? ' on' : ''}`} onClick={() => setTier('all')}>
            Any difficulty
          </button>
          {(Object.keys(TIERS) as Tier[]).map((t) => (
            <button key={t} type="button" className={`sg-filter sg-filter--${t}${tier === t ? ' on' : ''}`} onClick={() => setTier(t)}>
              {TIERS[t].emoji} {TIERS[t].label}
            </button>
          ))}
        </div>
        <div className="sg-row">
          <input className="input sg-search" type="search" placeholder="Search series, movie or scene…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search scenes" />
          <select className="input input--small" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Series or movies">
            <option value="all">📺🎞️ Series &amp; movies</option>
            <option value="series">📺 Series</option>
            <option value="movie">🎞️ Movies</option>
          </select>
          <select className="input input--small" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="easy">Easiest first</option>
            <option value="hard">Hardest first</option>
            <option value="speed">Fastest first</option>
          </select>
          <label className="field--check">
            <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> Good for {level.toUpperCase()}
          </label>
          <label className="field--check">
            <input type="checkbox" checked={onlyTech} onChange={(e) => setOnlyTech(e.target.checked)} /> 🤖 Tech &amp; hacking
          </label>
        </div>
      </div>

      {SCENES.length === 0 && <p className="callout">New scenes are on their way. Come back soon! 🍿</p>}
      {SCENES.length > 0 && list.length === 0 && <p className="muted">No scenes match these filters.</p>}
      <div className="sg-grid">
        {list.map((s) => {
          const d = sceneDifficulty(s);
          const best = bests.find((b) => b.scene === s.id && b.level === level);
          return (
            <Link key={s.id} to={`/escenas/${s.id}`} className="sg-card">
              <img className="sg-card__thumb" src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <div className="sg-card__body">
                <div className="sg-card__top">
                  <SceneTierBadge d={d} />
                  {s.tech && <span className="sg-chip">🤖 tech</span>}
                  {best && (
                    <span className="sg-chip sg-chip--best" title="Your best score at this level">
                      ✓ {best.score}
                    </span>
                  )}
                </div>
                <strong className="sg-card__title">{s.title}</strong>
                <span className="sg-card__artist">
                  {s.kind === 'series' ? '📺' : '🎞️'} {s.show}{s.year ? ` (${s.year})` : ''}
                </span>
                <div className="sg-card__meta">
                  <SceneGenreChip genre={s.genre} />
                  <span className="sg-chip">⏱ {Math.round(s.end - s.start)} s</span>
                  <span className="sg-chip">Good from {d.level.toUpperCase()}</span>
                </div>
                <SceneBars d={d} compact />
                <p className="sg-card__why">{sceneReasons(sceneStats(s), d, s.accentName).join(' · ')}</p>
              </div>
            </Link>
          );
        })}
      </div>
      <p className="muted small sg-credits">
        All clips are official uploads by the studios and TV networks, played from YouTube. We only keep the few lines of each short excerpt, to build the
        exercise.
      </p>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="card">
      <h2 className="section-title">📏 How we rate a scene</h2>
      <p className="muted">
        Real conversations are hard for many reasons, not only the words. Each scene gets a score from 0 to 100 mixing six things:
      </p>
      <ul className="sc-how">
        {PARTS.map((p) => (
          <li key={p.key}>
            <b>
              {p.label} · {Math.round(WEIGHTS[p.key] * 100)}%
            </b>{' '}
            <Es text={p.es} />
          </li>
        ))}
      </ul>
      <h3>Genres, from clearest to hardest</h3>
      <ul className="sc-how">
        {SCENE_GENRES.map((g) => (
          <li key={g.id}>
            {g.emoji} <b>{g.label}</b> <Es text={g.es} />
          </li>
        ))}
      </ul>
      <p className="muted">
        🟢 Easy &lt; 25 · 🟡 Medium &lt; 42 · 🟠 Hard &lt; 60 · 🔴 Expert. Harder scenes give more points on the leaderboard.
      </p>
    </section>
  );
}
