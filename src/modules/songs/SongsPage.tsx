import { useEffect, useMemo, useState } from 'react';
import '../../styles/game-banner.css';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { songMyBests, useOnlineClient, type SongBest } from './api';
import { SONGS, fitsLevel, songDifficulty } from './catalog';
import { GENRES, TIERS, type Genre, type Tier } from './difficulty';
import { DifficultyBars, GenreChip, TierBadge, reasons } from './DifficultyView';
import { LEVEL_RULES } from './gaps';
import { parseYouTubeId, sameLength, searchLyrics, sortByDuration, type LrclibRecord } from './lrclib';
import { getYouTubeInfo, songQueryFromVideo, type YouTubeInfo } from './players';
import { readShowExplicit, readSongLevel, writeShowExplicit, writeSongLevel } from './prefs';
import { SongLeaderboard } from './SongLeaderboard';
import './songs.css';

type Tab = 'songs' | 'ranking' | 'any';
type Sort = 'easy' | 'hard' | 'speed';

/** 🎵 Sing & Learn: practice listening with real songs, sorted by how hard they are to follow. */
export default function SongsPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'ranking' ? 'ranking' : params.get('tab') === 'any' ? 'any' : 'songs';
  const setTab = (t: Tab) => setParams(t === 'songs' ? {} : { tab: t }, { replace: true });
  const [level, setLevelState] = useState<LevelId>(readSongLevel);
  const setLevel = (l: LevelId) => {
    writeSongLevel(l);
    setLevelState(l);
  };

  return (
    <div className="sg">
      <section className="hero sg-hero">
        <p className="eyebrow">Listening practice</p>
        <h1>🎵 Sing &amp; Learn</h1>
        <p className="hero__lead">
          Play a real song and fill in the missing words while it plays. Songs are rated by how hard they are to <em>follow</em>: speed, vocabulary,
          slang and singing style. A slow ballad is not the same as rock or rap!
        </p>
        <Es
          block
          text="Escucha una canción real y completa las palabras que faltan mientras suena. Cada canción tiene una dificultad según su velocidad, vocabulario, jerga y estilo (no es lo mismo una balada lenta que un rock o un rap)."
        />
        <Link to="/pvp?mode=song" className="game-banner game-banner--duel pvp-banner">
          <span className="game-banner__emoji" aria-hidden="true">
            ⚔️
          </span>
          <span>
            <strong>Ranked PvP · play against a real rival</strong>
            <small>Same song, same gaps, at the same time. Win to climb from Bronze to Master.</small>
          </span>
        </Link>
        <div className="sg-levels" role="radiogroup" aria-label="Your English level">
          {LEVELS.map((l) => (
            <button key={l.id} type="button" role="radio" aria-checked={level === l.id} className={`sg-level${level === l.id ? ' on' : ''}`} onClick={() => setLevel(l.id)}>
              <b>{l.name}</b>
              <small>{LEVEL_RULES[l.id].mode === 'choice' ? 'pick the word' : LEVEL_RULES[l.id].hint ? 'type it (hint)' : 'type it'}</small>
            </button>
          ))}
        </div>
      </section>

      <div className="tabs sg-tabs" role="tablist">
        {(
          [
            ['songs', '🎶 Songs'],
            ['ranking', '🏆 Leaderboard'],
            ['any', '🔎 Any song'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
        <Link to="/pvp?mode=song" className="tab">
          ⚔️ PvP battles
        </Link>
      </div>

      {tab === 'songs' && <Catalog level={level} />}
      {tab === 'ranking' && <SongLeaderboard level={level} onLevel={setLevel} />}
      {tab === 'any' && <AnySong />}
    </div>
  );
}

function Catalog({ level }: { level: LevelId }) {
  const client = useOnlineClient();
  const [genre, setGenre] = useState<Genre | 'all'>('all');
  const [tier, setTier] = useState<Tier | 'all'>('all');
  const [onlyFit, setOnlyFit] = useState(false);
  const [onlyTech, setOnlyTech] = useState(false);
  const [explicit, setExplicit] = useState(readShowExplicit);
  const [sort, setSort] = useState<Sort>('easy');
  const [query, setQuery] = useState('');
  const [bests, setBests] = useState<SongBest[]>([]);

  useEffect(() => {
    if (!client) return;
    let off = false;
    songMyBests(client)
      .then((b) => !off && setBests(b))
      .catch(() => undefined);
    return () => {
      off = true;
    };
  }, [client]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SONGS.filter((s) => {
      const d = songDifficulty(s);
      return (
        (genre === 'all' || s.genre === genre) &&
        (tier === 'all' || d.tier === tier) &&
        (!onlyFit || fitsLevel(s, level)) &&
        (!onlyTech || s.tech) &&
        (explicit || !s.explicit) &&
        (!q || `${s.title} ${s.artist}`.toLowerCase().includes(q))
      );
    }).sort((a, b) =>
      sort === 'speed' ? b.stats.wps - a.stats.wps : sort === 'hard' ? songDifficulty(b).score - songDifficulty(a).score : songDifficulty(a).score - songDifficulty(b).score,
    );
  }, [genre, tier, onlyFit, onlyTech, explicit, sort, query, level]);

  const hiddenExplicit = SONGS.filter((s) => s.explicit).length;

  return (
    <section aria-label="Song list">
      <div className="sg-filters">
        <div className="sg-chips" role="group" aria-label="Genre">
          <button type="button" className={`sg-filter${genre === 'all' ? ' on' : ''}`} onClick={() => setGenre('all')}>
            All genres
          </button>
          {GENRES.map((g) => (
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
            <button key={t} type="button" className={`sg-filter sg-filter--${t}${tier === t ? ' on' : ''}`} onClick={() => setTier(t)} title={TIERS[t].es}>
              {TIERS[t].emoji} {TIERS[t].label}
            </button>
          ))}
        </div>
        <div className="sg-row">
          <input className="input sg-search" type="search" placeholder="Search title or artist…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search songs" />
          <select className="input input--small" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
            <option value="easy">Easiest first</option>
            <option value="hard">Hardest first</option>
            <option value="speed">Fastest first</option>
          </select>
          <label className="field--check">
            <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} /> Good for {level.toUpperCase()}
          </label>
          <label className="field--check">
            <input type="checkbox" checked={onlyTech} onChange={(e) => setOnlyTech(e.target.checked)} /> 🤖 Tech &amp; robots
          </label>
          <label className="field--check">
            <input
              type="checkbox"
              checked={explicit}
              onChange={(e) => {
                setExplicit(e.target.checked);
                writeShowExplicit(e.target.checked);
              }}
            />{' '}
            Show explicit (🅴 {hiddenExplicit})
          </label>
        </div>
      </div>

      {list.length === 0 && <p className="muted">No songs match these filters.</p>}
      <div className="sg-grid">
        {list.map((s) => {
          const d = songDifficulty(s);
          const best = bests.find((b) => b.song === s.id && b.level === level);
          return (
            <Link key={s.id} to={`/canciones/${s.id}`} className="sg-card">
              <img className="sg-card__thumb" src={`https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <div className="sg-card__body">
                <div className="sg-card__top">
                  <TierBadge d={d} />
                  {s.explicit && (
                    <span className="sg-chip sg-chip--explicit" title="Explicit lyrics">
                      🅴
                    </span>
                  )}
                  {s.tech && <span className="sg-chip">🤖 tech</span>}
                  {best && (
                    <span className="sg-chip sg-chip--best" title="Your best score at this level">
                      ✓ {best.score}
                    </span>
                  )}
                </div>
                <strong className="sg-card__title">{s.title}</strong>
                <span className="sg-card__artist">{s.artist}</span>
                <div className="sg-card__meta">
                  <GenreChip genre={s.genre} />
                  <span className="sg-chip">Good from {d.level.toUpperCase()}</span>
                </div>
                <DifficultyBars d={d} compact />
                <p className="sg-card__why">{reasons(s.stats, s.genre, d).join(' · ')}</p>
              </div>
            </Link>
          );
        })}
      </div>
      <p className="muted small sg-credits">
        Lyrics: <a href="https://lrclib.net" target="_blank" rel="noreferrer noopener">LRCLIB</a> (loaded when you play, never stored). Videos play from the
        official YouTube uploads.
      </p>
    </section>
  );
}

/**
 * Practice with any song (practice only, not ranked). The learner can paste a YouTube link
 * (we read its title and length and find lyrics of the same length) or type the song name.
 */
function AnySong() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<LrclibRecord[] | null>(null);
  const [picked, setPicked] = useState<LrclibRecord | null>(null);
  const [video, setVideo] = useState<(YouTubeInfo & { id: string }) | null>(null);
  const [yt, setYt] = useState('');
  const [genre, setGenre] = useState<Genre>('pop');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const ytId = video?.id ?? parseYouTubeId(yt);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  const run = async () => {
    setError('');
    setPicked(null);
    setResults(null);
    const link = parseYouTubeId(q);
    try {
      let current = video;
      let parts: { artist: string; track: string } | undefined;
      let query = q;
      if (link) {
        // A song from our catalogue? Open it directly (it counts for the leaderboard).
        const known = SONGS.find((s) => s.youtubeId === link);
        if (known) {
          navigate(`/canciones/${known.id}`);
          return;
        }
        setBusy('Reading the video…');
        const info = await getYouTubeInfo(link);
        current = { ...info, id: link };
        setVideo(current);
        const sq = songQueryFromVideo(info.title, info.author);
        parts = { artist: sq.artist, track: sq.track };
        query = sq.query;
        setQ(sq.query);
      }
      setBusy('Searching lyrics…');
      let list = await searchLyrics(query, parts);
      if (current) {
        list = sortByDuration(list, current.duration);
        const match = list[0];
        if (match && sameLength(match, current.duration)) setPicked(match);
      }
      setResults(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed.');
    } finally {
      setBusy('');
    }
  };

  const clearVideo = () => {
    setVideo(null);
    setPicked(null);
    setResults(null);
  };

  return (
    <section className="card sg-any">
      <h2 className="section-title">🔎 Practice with any song</h2>
      <p className="muted">
        <b>Paste a YouTube link</b> (or type the song name and artist). We find the synced lyrics that match the video and measure the difficulty. These
        songs are for practice only (they don't count for the leaderboard).
      </p>
      <Es
        block
        text="Pega el enlace de YouTube de la canción (o escribe el nombre y el artista). Buscamos la letra sincronizada que dure lo mismo que el video. Funciona mejor con el video oficial o el 'Official Audio'."
      />
      <form
        className="sg-row"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <input
          className="input sg-search"
          type="search"
          placeholder="https://youtube.com/watch?v=…  or  Adele Hello"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={200}
          aria-label="YouTube link, or song title and artist"
        />
        <button className="btn" type="submit" disabled={!!busy || q.trim().length < 2}>
          {busy || (parseYouTubeId(q) ? 'Find lyrics for this video' : 'Search lyrics')}
        </button>
      </form>
      {video && (
        <p className="sg-video-info">
          <img src={`https://i.ytimg.com/vi/${video.id}/default.jpg`} alt="" width={64} height={48} referrerPolicy="no-referrer" />
          <span>
            🎬 <b>{video.title}</b> <span className="muted">· {video.author} · ⏱ {fmt(video.duration)}</span>
          </span>
          <button type="button" className="link-btn" onClick={clearVideo}>
            remove video
          </button>
        </p>
      )}
      {error && <p className="feedback feedback--bad">{error}</p>}
      {results && results.length === 0 && (
        <p className="callout">
          No synced lyrics found. {video ? 'Edit the song name in the box (for example "Artist Title") and search again.' : 'Try another spelling, or "Artist Title".'}
        </p>
      )}
      {results && results.length > 0 && !picked && (
        <>
          {video && !sameLength(results[0]!, video.duration) && (
            <p className="callout">
              None of these lyrics lasts exactly {fmt(video.duration)} like your video, so they could go out of sync (you can fix it with the Lyrics sync
              buttons). Tip: the “Official Audio” or “Artist - Topic” upload usually matches.
            </p>
          )}
          <p className="muted small">Pick the lyrics:</p>
          <ul className="sg-results">
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" className={`sg-result${video && sameLength(r, video.duration) ? ' sg-match' : ''}`} onClick={() => setPicked(r)}>
                  <strong>{r.trackName}</strong> <span className="muted">· {r.artistName}</span>
                  <span className="sg-chip">⏱ {fmt(r.duration)}</span>
                  {video && sameLength(r, video.duration) && <span className="sg-chip sg-chip--best">✓ same length</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {picked && (
        <div className="sg-picked">
          <p>
            {video && sameLength(picked, video.duration) ? '✅ Lyrics found: ' : 'Lyrics: '}
            <strong>{picked.trackName}</strong> · {picked.artistName} · ⏱ {fmt(picked.duration)}{' '}
            <button type="button" className="link-btn" onClick={() => setPicked(null)}>
              change
            </button>
          </p>
          {!video && (
            <label className="field">
              <span>YouTube link of the same version (about {fmt(picked.duration)} long)</span>
              <input className="input" value={yt} onChange={(e) => setYt(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" inputMode="url" />
            </label>
          )}
          <label className="field">
            <span>Genre</span>
            <select className="input" value={genre} onChange={(e) => setGenre(e.target.value as Genre)}>
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.label}
                </option>
              ))}
            </select>
          </label>
          {!video && yt && !ytId && <p className="feedback feedback--bad">That doesn't look like a YouTube link.</p>}
          <button
            className="btn"
            type="button"
            disabled={!ytId}
            onClick={() =>
              navigate(
                `/canciones/libre?${new URLSearchParams({ lrc: String(picked.id), yt: ytId ?? '', g: genre, t: picked.trackName.slice(0, 100), a: picked.artistName.slice(0, 100), d: String(Math.round(picked.duration)), ...(video && video.id === ytId ? { vd: String(Math.round(video.duration)) } : {}) })}`,
              )
            }
          >
            ▶ Practice this song
          </button>
        </div>
      )}
    </section>
  );
}
