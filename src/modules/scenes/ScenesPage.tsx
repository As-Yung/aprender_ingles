import { useEffect, useMemo, useState } from 'react';
import '../../styles/game-banner.css';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { TIERS, type Tier } from '../songs/difficulty';
import { parseYouTubeId } from '../songs/lrclib';
import { getYouTubeInfo, type YouTubeInfo } from '../songs/players';
import '../songs/songs.css';
import { sceneMyBests, useOnlineClient, type SceneBest } from './api';
import { SCENES, fitsLevel, sceneDifficulty, sceneStats } from './catalog';
import { SCENE_GENRES, WEIGHTS, type SceneGenre } from './difficulty';
import {
  CUSTOM_ID,
  MAX_EXCERPT,
  MAX_LINES,
  clampTo,
  customToScene,
  looksEnglish,
  looksLikeIntro,
  parseTranscript,
  readCustomScene,
  suggestExcerpt,
  writeCustomScene,
} from './custom';
import type { SceneLine } from './difficulty';
import { SCENE_RULES } from './gaps';
import { readSceneLevel, writeSceneLevel } from './prefs';
import { SceneLeaderboard } from './SceneLeaderboard';
import { PARTS, SceneBars, SceneGenreChip, SceneTierBadge, sceneReasons } from './SceneView';
import './scenes.css';

type Tab = 'scenes' | 'any' | 'ranking' | 'how';
type Sort = 'easy' | 'hard' | 'speed';

/** 🎬 Scene Practice: vocabulary and real phrases from short official TV & movie clips. */
export default function ScenesPage() {
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: Tab = tabParam === 'ranking' || tabParam === 'how' || tabParam === 'any' ? tabParam : 'scenes';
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
            ['any', '🔗 Your video'],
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
      {tab === 'any' && <YourVideo />}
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

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * 🔗 Practice with any YouTube video (practice only, not ranked): paste the link and the video's
 * transcript, we skip the intro and suggest a ~50 s part; the learner can move the start and end.
 */
function YourVideo() {
  const navigate = useNavigate();
  const saved = useMemo(readCustomScene, []);
  const [link, setLink] = useState(saved ? `https://www.youtube.com/watch?v=${saved.youtubeId}` : '');
  const [video, setVideo] = useState<(YouTubeInfo & { id: string }) | null>(
    saved ? { id: saved.youtubeId, title: saved.title, author: saved.channel, duration: saved.duration } : null,
  );
  const [text, setText] = useState('');
  const [lines, setLines] = useState<SceneLine[]>(saved?.lines ?? []);
  const [range, setRange] = useState<{ from: number; to: number }>(saved ? { from: saved.from, to: saved.to } : { from: 0, to: 0 });
  const [skipped, setSkipped] = useState(0);
  const [genre, setGenre] = useState<SceneGenre>(saved?.genre ?? 'sitcom');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadVideo = async () => {
    setError('');
    const id = parseYouTubeId(link);
    if (!id) return setError("That doesn't look like a YouTube link.");
    const known = SCENES.find((s) => s.youtubeId === id);
    if (known) return navigate(`/escenas/${known.id}`);
    setBusy(true);
    try {
      const info = await getYouTubeInfo(id);
      if (video?.id !== id) {
        setLines([]);
        setText('');
      }
      setVideo({ ...info, id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this video.');
    } finally {
      setBusy(false);
    }
  };

  const applyTranscript = (raw: string) => {
    setText(raw);
    const parsed = parseTranscript(raw);
    setLines(parsed);
    const s = suggestExcerpt(parsed);
    setRange({ from: s.from, to: s.to });
    setSkipped(s.skipped);
  };

  const readFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2_000_000) return setError('That file is too big for a subtitle file.');
    void f.text().then(applyTranscript);
  };

  const setFrom = (i: number) => setRange((r) => ({ from: i, to: clampTo(lines, i, Math.max(i, r.to)) }));
  const setTo = (i: number) => setRange((r) => (i < r.from ? { from: i, to: clampTo(lines, i, r.from) } : { from: r.from, to: clampTo(lines, r.from, i) }));

  const custom = video && lines.length ? { youtubeId: video.id, title: video.title, channel: video.author, duration: video.duration, genre, lines, ...range, offset: saved?.youtubeId === video.id ? saved.offset : 0 } : null;
  const preview = custom ? customToScene(custom) : null;
  const tooLong = !!video && video.duration > 0 && lines.length > 0 && lines[lines.length - 1]!.t > video.duration + 5;
  const english = lines.length === 0 || looksEnglish(lines);
  const d = preview ? sceneDifficulty(preview) : null;

  const start = () => {
    if (!custom) return;
    writeCustomScene(custom);
    navigate(`/escenas/${CUSTOM_ID}`);
  };

  return (
    <section className="card sg-any sc-any">
      <h2 className="section-title">🔗 Practice with any video</h2>
      <p className="muted">
        Use a YouTube video you like: a series clip, a movie scene, a vlog, a talk… Paste its link and its transcript. We skip the intro (music, the channel
        saying hello) and you choose the part to practice. Practice only: these videos don't count for the leaderboard.
      </p>
      <Es
        block
        text="Usa cualquier video de YouTube. Pega el enlace y la transcripción del video. Saltamos la intro (música o la presentación del canal) y tú eliges la parte que quieres practicar. Si el video no tiene intro, empieza desde la primera frase."
      />

      <h3>1. The video</h3>
      <form
        className="sg-row"
        onSubmit={(e) => {
          e.preventDefault();
          void loadVideo();
        }}
      >
        <input
          className="input sg-search"
          type="url"
          inputMode="url"
          placeholder="https://www.youtube.com/watch?v=…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          maxLength={300}
          aria-label="YouTube link"
        />
        <button className="btn" type="submit" disabled={busy || link.trim().length < 5}>
          {busy ? 'Reading the video…' : 'Use this video'}
        </button>
      </form>
      {video && (
        <p className="sg-video-info">
          <img src={`https://i.ytimg.com/vi/${video.id}/default.jpg`} alt="" width={64} height={48} referrerPolicy="no-referrer" />
          <span>
            🎬 <b>{video.title}</b> <span className="muted">· {video.author}{video.duration ? ` · ⏱ ${fmt(video.duration)}` : ''}</span>
          </span>
        </p>
      )}
      {error && <p className="feedback feedback--bad">{error}</p>}

      {video && (
        <>
          <h3>2. Its transcript</h3>
          <ol className="sc-any__steps muted small">
            <li>
              Open the video on{' '}
              <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer noopener">
                YouTube
              </a>{' '}
              (computer), click <b>…more</b> under the video, then <b>Show transcript</b>.
            </li>
            <li>Select all the lines of the transcript (with their times) and copy them.</li>
            <li>Paste them here. An .srt or .vtt subtitle file works too.</li>
          </ol>
          <p className="callout small">
            📱 <b>On a phone?</b> The YouTube app doesn't let you copy the transcript. Open youtube.com in your phone's browser, turn on <b>Desktop site</b> in the
            browser menu (⋮ or Aa), then follow the same steps: <b>…more</b> → <b>Show transcript</b>, long-press the first line and drag to the last one to select
            them, and copy. It's easier on a computer.
          </p>
          <Es
            block
            text="¿Desde el celular? La app de YouTube no deja copiar la transcripción. Abre youtube.com en el navegador del celular, activa 'Sitio de escritorio' (o 'Versión para computador') en el menú del navegador (⋮ en Chrome, Aa en Safari) y sigue los mismos pasos: '…más' → 'Mostrar transcripción', mantén presionada la primera línea, arrastra hasta la última y copia. En un computador es más fácil."
          />
          <Es
            block
            text="En YouTube (computador): abre el video, haz clic en '…más' debajo del video y luego en 'Mostrar transcripción'. Selecciona todas las líneas con sus tiempos, cópialas y pégalas aquí. Si la transcripción sale en español, cambia el idioma de YouTube a inglés o usa un archivo .srt en inglés."
          />
          <textarea
            className="input"
            value={text}
            onChange={(e) => applyTranscript(e.target.value)}
            placeholder={'0:05\nHey, what are you doing here?\n0:07\nI could ask you the same thing.'}
            aria-label="Transcript"
            spellCheck={false}
          />
          <label className="field">
            <span>…or open a subtitle file (.srt, .vtt, .txt)</span>
            <input type="file" accept=".srt,.vtt,.txt,text/plain,text/vtt" onChange={(e) => readFile(e.target.files?.[0])} />
          </label>
          {text.trim() && lines.length === 0 && (
            <p className="feedback feedback--bad">We couldn't find times in that text. Copy the transcript with its times (like 0:05), or use an .srt file.</p>
          )}
          {!english && <p className="callout">This transcript doesn't look like English. Switch YouTube to English (or use English subtitles) so you practice English words.</p>}
          {tooLong && (
            <p className="callout">
              These subtitles are longer than the video, so they may be from another version. You can fix it later: watch the whole clip and tap a line when you
              hear it.
            </p>
          )}
        </>
      )}

      {video && lines.length > 0 && preview && (
        <>
          <h3>3. The part to practice</h3>
          <p>
            From <b>{fmt(preview.start)}</b> to <b>{fmt(preview.end)}</b> · {range.to - range.from + 1} lines · {Math.round(preview.end - preview.start)} s
            {d && (
              <>
                {' '}
                · <SceneTierBadge d={d} />
              </>
            )}
          </p>
          <p className="muted small">
            {skipped > 0
              ? `We skipped ${skipped} line${skipped === 1 ? '' : 's'} at the start that look like the channel's intro. `
              : 'No intro talk found: it starts with the first line (music or silence before it is skipped). '}
            Press <b>Start</b> or <b>End</b> on any line to change it (up to {MAX_LINES} lines and {MAX_EXCERPT / 60} minutes).
          </p>
          <Es block text="Las líneas en gris parecen la presentación del canal. Usa los botones Start y End para elegir otra parte." />
          <ol className="sc-pick" aria-label="Transcript lines">
            {lines.map((l, i) => (
              <li key={i} className={`${i >= range.from && i <= range.to ? 'is-in' : ''}${looksLikeIntro(l.text) ? ' is-intro' : ''}`}>
                <span className="sc-pick__t">{fmt(l.t)}</span>
                <span className="sc-pick__text">{l.text}</span>
                <span className="sc-pick__btns">
                  <button type="button" className="btn btn--small btn--ghost" onClick={() => setFrom(i)} aria-pressed={i === range.from} disabled={i === range.from}>
                    Start
                  </button>
                  <button type="button" className="btn btn--small btn--ghost" onClick={() => setTo(i)} aria-pressed={i === range.to} disabled={i === range.to}>
                    End
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <label className="field">
            <span>What kind of video is it?</span>
            <select className="input" value={genre} onChange={(e) => setGenre(e.target.value as SceneGenre)}>
              {SCENE_GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn--block sg-start" onClick={start}>
            ▶ Practice this part
          </button>
          <p className="muted small">The transcript stays on this device. It is not sent to our server.</p>
        </>
      )}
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
