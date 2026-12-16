import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { SelectionButton, TapWords, TranslatePop, tappedText, useSelectionIn, useTapDict, type TapPick } from '../../components/translate/TapTranslate';
import { useMediaBugs } from '../../components/translate/useMediaBugs';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { useAuth } from '../../core/auth/AuthContext';
import { useSongRun, type SongRun } from './api';
import { findSong, songDifficulty, type Song } from './catalog';
import { GENRES, analyzeLyrics, genreInfo, scoreDifficulty, type Genre, type LyricLine } from './difficulty';
import { DifficultyBars, GenreChip, TierBadge, reasons } from './DifficultyView';
import { buildExercise, checkAnswer, LEVEL_RULES, type Exercise, type Gap } from './gaps';
import { findLinesFor, loadLines } from './lrclib';
import { createYouTubePlayer, type MusicPlayer } from './players';
import { MAX_OFFSET, readOffset, readSongLevel, writeOffset, writeSongLevel } from './prefs';
import { SongLeaderboard } from './SongLeaderboard';
import { createSpotifyPlayer, disconnectSpotify, findTrack, spotifyConfigured, startSpotifyLogin, useSpotify, type SpotifyTrack } from './spotify';
import type { DuelBinding } from '../pvp/binding';
import './songs.css';

type Phase = 'setup' | 'playing' | 'done';
/**
 * Seconds the "⏪" button goes back. A sung line lasts ~3–4 s in most songs (and less in rap),
 * so 5 s replays the whole line plus a short lead-in, which helps the ear "lock in" before the word.
 */
export const REWIND_SECONDS = 5;
type Source = 'youtube' | 'spotify';
interface Result {
  typed: string;
  ok: boolean;
}

/** Builds a practice-only song from the "Any song" form (query string). */
function customSong(p: URLSearchParams): Song | null {
  const lrc = Number(p.get('lrc'));
  const yt = p.get('yt') ?? '';
  const g = p.get('g') as Genre;
  if (!Number.isInteger(lrc) || lrc <= 0 || !/^[A-Za-z0-9_-]{11}$/.test(yt)) return null;
  return {
    id: 'libre',
    title: (p.get('t') ?? 'Song').slice(0, 100),
    artist: (p.get('a') ?? '').slice(0, 100),
    genre: GENRES.some((x) => x.id === g) ? g : 'pop',
    youtubeId: yt,
    lrclibId: lrc,
    duration: Math.min(1200, Math.max(30, Number(p.get('d')) || 240)),
    videoDuration: Number(p.get('vd')) > 0 ? Math.min(7200, Number(p.get('vd'))) : undefined,
    stats: { wps: 0, peakWps: 0, rareShare: 0, uniqueRatio: 0, slangPer100: 0, totalWords: 0 },
  };
}

export default function SongPlayPage() {
  const { songId } = useParams();
  const [params] = useSearchParams();
  const song = useMemo(() => (songId === 'libre' ? customSong(params) : findSong(songId)), [songId, params]);
  if (!song) {
    return (
      <div className="sg">
        <p className="callout">This song doesn't exist.</p>
        <Link to="/canciones" className="btn">
          ← All songs
        </Link>
      </div>
    );
  }
  return <SongPlayer key={`${song.id}-${song.lrclibId}-${song.youtubeId}`} song={song} />;
}

/** Plays one song. With `duel`, it is one side of a ranked PvP match (level, seed and scoring come from the match). */
export function SongPlayer({ song, duel }: { song: Song; duel?: DuelBinding }) {
  const ranked = song.id !== 'libre';
  const { session } = useAuth();
  const location = useLocation();
  const spotify = useSpotify();
  const { recordActivity, recordMedia } = useProgress();
  const soloRun = useSongRun();
  const run = duel?.run ?? soloRun;

  const [level, setLevelState] = useState<LevelId>(() => duel?.level ?? readSongLevel());
  const [source, setSource] = useState<Source>(spotify.status === 'ready' && ranked && !duel ? 'spotify' : 'youtube');
  const [phase, setPhase] = useState<Phase>('setup');
  const [lines, setLines] = useState<LyricLine[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [playerError, setPlayerError] = useState('');
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [ended, setEnded] = useState(false);
  const offsetKey = song.id === 'libre' ? `libre-${song.lrclibId}-${song.youtubeId}` : song.id;
  const [delay, setDelayState] = useState(() => readOffset(offsetKey));
  const [synced, setSynced] = useState(() => readOffset(offsetKey) !== 0);
  const [syncNote, setSyncNote] = useState('');
  /** "Lyrics out of time" mode: the music keeps playing (no stops at gaps) until the user taps the line they hear. */
  const [resyncing, setResyncing] = useState(false);
  /** Real length of the YouTube video, read from the player (catalogue songs can still differ from the lyrics). */
  const [videoLen, setVideoLen] = useState(0);
  const [typed, setTyped] = useState('');
  const [flash, setFlash] = useState<Result | null>(null);
  const [final, setFinal] = useState<SongRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState<SpotifyTrack | null>(null);
  const [pick, setPick] = useState<TapPick | null>(null);
  const pausedForPick = useRef(false);
  const dict = useTapDict();
  const toBugHunt = useMediaBugs('song', `${song.title} · ${song.artist}`, dict);

  const host = useRef<HTMLDivElement>(null);
  const player = useRef<MusicPlayer | null>(null);
  const lyricsBox = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef(results);
  resultsRef.current = results;
  const rewindRef = useRef<() => void>(() => undefined);
  const selection = useSelectionIn(lyricsBox);
  const delayRef = useRef(delay);
  delayRef.current = delay;

  // Measured difficulty: from the catalogue, or computed from the lyrics for "any song".
  const difficulty = useMemo(() => {
    if (ranked) return songDifficulty(song);
    if (!lines) return null;
    return scoreDifficulty(analyzeLyrics(lines), song.genre);
  }, [ranked, song, lines]);
  const stats = useMemo(() => (ranked || !lines ? song.stats : analyzeLyrics(lines)), [ranked, song, lines]);

  const setLevel = (l: LevelId) => {
    writeSongLevel(l);
    setLevelState(l);
  };
  const setDelay = (v: number) => {
    const r = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, Math.round(v * 20) / 20));
    writeOffset(offsetKey, r);
    setDelayState(r);
    delayRef.current = r;
    setSynced(true);
    setResyncing(false);
  };

  // The video is longer/shorter than the synced lyrics (intro, outro, a different cut) → the user must sync once.
  // Pasted videos bring their length in the link; for catalogue songs it is read from the player once it plays.
  const knownVideoLen = song.videoDuration ?? (source === 'youtube' ? videoLen : 0);
  const lengthGap = knownVideoLen ? knownVideoLen - song.duration : 0;
  const needsSync = Math.abs(lengthGap) > 3;
  const holdGapsRef = useRef(false);
  holdGapsRef.current = (needsSync && !synced) || resyncing;

  // Read the real video length as soon as it plays (YouTube knows it only after loading).
  useEffect(() => {
    if (!playing || source !== 'youtube' || song.videoDuration || videoLen) return;
    const d = player.current?.duration?.() ?? 0;
    if (d > 0) setVideoLen(Math.round(d));
  }, [playing, source, song.videoDuration, videoLen]);

  /** "Lyrics out of time?": keep the music going (no stops at gaps) until the user taps the line they hear. */
  const startResync = () => {
    const p = player.current;
    if (!p || phase !== 'playing') return;
    setResyncing(true);
    setWaiting(false);
    setFlash(null);
    if (!p.playing()) {
      setEnded(false);
      p.play();
    }
  };

  /** "Tap the line you hear": the tapped line starts now, so the lyrics jump into place in one tap. */
  const syncToLine = (i: number) => {
    const p = player.current;
    const line = exercise?.lines[i];
    if (!p || !line) return;
    // A paused player would give the wrong moment: play again and wait for the tap on the line they hear.
    if (!p.playing()) {
      startResync();
      return;
    }
    const d = p.time() - line.t;
    setDelay(d);
    setCurrent(i);
    setSyncNote(`Synced ✓ (${d > 0 ? '+' : ''}${(Math.round(d * 20) / 20).toFixed(2)} s)`);
    window.setTimeout(() => setSyncNote(''), 2000);
  };

  // 1) Lyrics (YouTube version) as soon as the page opens.
  useEffect(() => {
    let off = false;
    loadLines(song.lrclibId).then(
      (l) => !off && setLines(l),
      (e: Error) => !off && setLoadError(e.message),
    );
    return () => {
      off = true;
    };
  }, [song.lrclibId]);

  // 2) YouTube player is created up front so "Start" can play inside the click (mobile autoplay rules).
  useEffect(() => {
    if (source !== 'youtube' || !host.current) return;
    let off = false;
    setPlayerError('');
    const el = host.current;
    void createYouTubePlayer(el, song.youtubeId, {
      onPlayingChange: (p) => setPlaying(p),
      onEnded: () => setEnded(true),
      onError: (m) => setPlayerError(m),
    }).then(
      (p) => {
        if (off) p.destroy();
        else player.current = p;
      },
      (e: Error) => !off && setPlayerError(e.message),
    );
    return () => {
      off = true;
      player.current?.destroy();
      player.current = null;
    };
  }, [source, song.youtubeId]);

  useEffect(() => () => player.current?.destroy(), []);

  const activeGap: Gap | null = useMemo(() => exercise?.gaps.find((g) => !results[g.index]) ?? null, [exercise, results]);
  const answeredAll = !!exercise && exercise.gaps.every((g) => results[g.index]);

  // 3) Sync loop: highlight the current line and pause at the end of a line with a pending gap.
  useEffect(() => {
    if (phase !== 'playing' || !exercise) return;
    const id = window.setInterval(() => {
      const p = player.current;
      if (!p) return;
      const now = p.time() - delayRef.current;
      let idx = -1;
      for (let i = 0; i < exercise.lines.length; i++) {
        if (exercise.lines[i]!.t <= now + 0.05) idx = i;
        else break;
      }
      setCurrent(idx);
      const pending = exercise.gaps.find((g) => !resultsRef.current[g.index]);
      // Until a mismatched video is synced, don't stop for gaps (the lyrics are still in the wrong place).
      if (pending && p.playing() && !holdGapsRef.current) {
        const line = exercise.lines[pending.line];
        if (line && now >= line.end - 0.15) {
          p.pause();
          setWaiting(true);
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, exercise]);

  // Keep the current line in the middle of the lyrics box.
  useEffect(() => {
    const box = lyricsBox.current;
    const el = box?.querySelector<HTMLElement>(`[data-line="${current}"]`);
    if (box && el) box.scrollTo?.({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [current]);

  // ← key = go back a few seconds (except while typing in a text box).
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== 'ArrowLeft' || e.altKey || e.ctrlKey || e.metaKey || t?.closest('input, textarea, select')) return;
      e.preventDefault();
      rewindRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  useEffect(() => {
    if (waiting) inputRef.current?.focus();
  }, [waiting, activeGap]);

  const finish = useCallback(async () => {
    setBusy(true);
    player.current?.pause();
    const r = await run.finish();
    setFinal(r);
    setPhase('done');
    setBusy(false);
    recordActivity();
    // Best accuracy per level, used by the lesson exams (catalogue songs only).
    if (ranked && exercise && exercise.gaps.length) {
      const ok = exercise.gaps.filter((g) => resultsRef.current[g.index]?.ok).length;
      recordMedia('song', song.id, level, (ok / exercise.gaps.length) * 100);
    }
  }, [run, recordActivity, recordMedia, exercise, level, song, ranked]);

  // Song over and everything answered → results.
  useEffect(() => {
    if (phase === 'playing' && ended && answeredAll) void finish();
  }, [phase, ended, answeredAll, finish]);

  const start = async () => {
    if (!lines) return;
    setPlayerError('');
    setResults({});
    setFinal(null);
    setEnded(false);
    setWaiting(false);
    setFlash(null);
    setTyped('');
    let useLines = lines;
    if (source === 'spotify') {
      setBusy(true);
      try {
        const t = await findTrack(song.title, song.artist, song.duration);
        if (!t) throw new Error('This song was not found on Spotify.');
        setTrack(t);
        // Lyrics timed for the Spotify version when its length differs from the video.
        if (Math.abs(t.durationMs / 1000 - song.duration) > 2) {
          useLines = (await findLinesFor(song.artist.split(/ ft\.| feat\./)[0] ?? song.artist, song.title, t.durationMs / 1000)) ?? lines;
        }
        player.current?.destroy();
        player.current = await createSpotifyPlayer(t.uri, {
          onPlayingChange: (p) => setPlaying(p),
          onEnded: () => setEnded(true),
          onError: (m) => setPlayerError(m),
        });
      } catch (e) {
        setPlayerError(e instanceof Error ? e.message : 'Spotify failed.');
        setBusy(false);
        return;
      }
      setBusy(false);
    } else {
      if (!player.current) {
        setPlayerError('The video is still loading. Try again in a second.');
        return;
      }
      player.current.seek(0);
      player.current.play();
    }
    const ex = buildExercise(useLines, level, duel?.seed ?? Math.floor(Math.random() * 2 ** 31));
    setExercise(ex);
    setPhase('playing');
    if (ranked && ex.gaps.length) void run.start(song.id, level, ex.gaps.length);
  };

  const answer = (gap: Gap, value: string) => {
    if (!exercise || results[gap.index]) return;
    const ok = checkAnswer(gap, value);
    const res = { typed: value.trim(), ok };
    setResults((r) => ({ ...r, [gap.index]: res }));
    setFlash(res);
    setTyped('');
    if (ranked) void run.answer(gap.index, ok);
    toBugHunt(gap.answer, exercise.lines[gap.line]?.text ?? '', ok);
    // Resume when the paused line has no more gaps.
    const lineGaps = exercise.lines[gap.line]?.gaps ?? [];
    const rest = lineGaps.filter((i) => i !== gap.index && !resultsRef.current[i]);
    if (waiting && rest.length === 0) {
      window.setTimeout(() => {
        setWaiting(false);
        setFlash(null);
        if (!ended) player.current?.play();
      }, ok ? 700 : 1600);
    } else {
      window.setTimeout(() => setFlash(null), 1200);
    }
  };

  const replayLine = () => {
    if (!exercise || !player.current) return;
    const li = activeGap ? activeGap.line : Math.max(0, current);
    const line = exercise.lines[li];
    if (!line) return;
    setWaiting(false);
    setEnded(false);
    player.current.seek(Math.max(0, line.t + delay - 0.6));
    player.current.play();
  };

  /** Go back a few seconds and play again (a sung line lasts ~3–4 s, so 5 s replays it with a lead-in). */
  const rewind = () => {
    const p = player.current;
    if (!p) return;
    setWaiting(false);
    setEnded(false);
    p.seek(Math.max(0, p.time() - REWIND_SECONDS));
    p.play();
  };

  rewindRef.current = rewind;

  /** Line text with the gaps that are still open hidden, so "translate the line" never gives an answer away. */
  const visibleLine = (i: number) =>
    (exercise?.lines[i]?.pieces ?? [])
      .map((p) => (p.kind === 'text' ? p.text : resultsRef.current[p.gap] ? exercise!.gaps[p.gap]!.answer : '___'))
      .join('');

  /** Tap-to-translate: the song waits while the learner reads the translation. */
  const openPick = (text: string, line: number) => {
    const p = player.current;
    if (p?.playing() && !pick) {
      p.pause();
      pausedForPick.current = true;
    }
    setPick({ text, line: visibleLine(line) });
  };
  const closePick = () => {
    setPick(null);
    if (pausedForPick.current) {
      pausedForPick.current = false;
      if (!waiting && !ended) player.current?.play();
    }
  };
  const syncMode = resyncing || (needsSync && !synced);

  const togglePlay = () => {
    const p = player.current;
    if (!p) return;
    if (p.playing()) p.pause();
    else {
      setWaiting(false);
      p.play();
    }
  };

  const correct = Object.values(results).filter((r) => r.ok).length;
  const total = exercise?.gaps.length ?? 0;
  const rule = LEVEL_RULES[level];
  const localScore = useMemo(() => {
    if (!exercise || !difficulty) return 0;
    let s = 0;
    let streak = 0;
    for (const g of exercise.gaps) {
      const r = results[g.index];
      if (!r) continue;
      if (r.ok) {
        streak++;
        s += Math.round(rule.points * (1 + difficulty.score / 100)) + 5 * Math.min(streak - 1, 10);
      } else streak = 0;
    }
    return s;
  }, [exercise, results, difficulty, rule.points]);

  const g = genreInfo(song.genre);

  return (
    <div className="sg sg-play">
      <nav className="breadcrumb">
        <Link to="/canciones">🎵 Sing &amp; Learn</Link> / <span>{song.title}</span>
      </nav>
      <header className="sg-play__head">
        <div>
          <h1>{song.title}</h1>
          <p className="muted">
            {song.artist} · <GenreChip genre={song.genre} /> {song.explicit && <span className="sg-chip sg-chip--explicit">🅴 explicit</span>}
            {!ranked && <span className="sg-chip">Practice only</span>}
          </p>
        </div>
        {difficulty && <TierBadge d={difficulty} />}
      </header>
      {duel?.panel}

      <div className="sg-play__grid">
        <div className="sg-stage">
          {source === 'youtube' ? (
            <div className="sg-video" ref={host} />
          ) : (
            <div className="sg-spotify">
              {track?.image ? <img src={track.image} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true">🎧</span>}
              <p>{track ? `${track.name} · ${track.artists}` : 'Spotify player'}</p>
            </div>
          )}
          {playerError && (
            <p className="feedback feedback--bad">
              {playerError}{' '}
              {source === 'youtube' && (
                <a href={`https://www.youtube.com/watch?v=${song.youtubeId}`} target="_blank" rel="noreferrer noopener">
                  Open on YouTube
                </a>
              )}
            </p>
          )}

          {phase === 'playing' && (
            <div className="sg-controls">
              <button type="button" className="btn btn--small" onClick={togglePlay}>
                {playing ? '⏸ Pause' : '▶ Play'}
              </button>
              <button type="button" className="btn btn--small btn--ghost" onClick={replayLine} title="Listen to the line again">
                ⟲ Repeat line
              </button>
              <button type="button" className="btn btn--small btn--ghost" onClick={rewind} title={`Go back ${REWIND_SECONDS} seconds (key: ←)`}>
                ⏪ {REWIND_SECONDS} s
              </button>
              <span className="sg-sync" title="If the lyrics appear too early or too late, move them">
                Lyrics sync
                <button type="button" className="icon-btn icon-btn--small" onClick={() => setDelay(delay - 0.25)} aria-label="Show lyrics earlier">
                  −
                </button>
                <b>{delay > 0 ? '+' : ''}{delay.toFixed(2)}s</b>
                <button type="button" className="icon-btn icon-btn--small" onClick={() => setDelay(delay + 0.25)} aria-label="Show lyrics later">
                  +
                </button>
                {delay !== 0 && (
                  <button type="button" className="link-btn" onClick={() => setDelay(0)}>
                    reset
                  </button>
                )}
              </span>
              {answeredAll && (
                <button type="button" className="btn btn--small btn--ok" onClick={() => void finish()} disabled={busy}>
                  🏁 See results
                </button>
              )}
            </div>
          )}

          {phase === 'setup' && (
            <div className="card sg-setup">
              {difficulty ? (
                <>
                  <h2 className="section-title">Why is it {difficulty.tier === 'easy' ? 'easy' : difficulty.tier === 'medium' ? 'medium' : 'hard'}?</h2>
                  <p className="sg-card__why">{reasons(stats, song.genre, difficulty).join(' · ')}</p>
                  {song.note && <p className="muted">{song.note}</p>}
                  <DifficultyBars d={difficulty} />
                  <p className="muted small">
                    {g.emoji} {g.label}: <Es text={g.es} /> · Good from <b>{difficulty.level.toUpperCase()}</b>
                  </p>
                </>
              ) : (
                <p className="muted">{loadError || 'Measuring difficulty…'}</p>
              )}

              <h2 className="section-title">{duel ? `Match level: ${level.toUpperCase()}` : 'Your level'}</h2>
              {!duel && (
                <div className="sg-levels sg-levels--small" role="radiogroup" aria-label="Level">
                  {LEVELS.map((l) => (
                    <button key={l.id} type="button" role="radio" aria-checked={level === l.id} className={`sg-level${level === l.id ? ' on' : ''}`} onClick={() => setLevel(l.id)}>
                      <b>{l.name}</b>
                    </button>
                  ))}
                </div>
              )}
              <p className="muted small">
                {rule.mode === 'choice' ? 'Pick the missing word from 4 options.' : rule.hint ? 'Type the missing word (first letter shown).' : 'Type the missing word.'} Up to{' '}
                {rule.maxGaps} gaps. The song pauses at each gap until you answer.
              </p>

              {ranked && !duel && spotifyConfigured() && (
                <>
                  <h2 className="section-title">Play with</h2>
                  <div className="sg-row" role="radiogroup" aria-label="Music source">
                    <button type="button" role="radio" aria-checked={source === 'youtube'} className={`sg-filter${source === 'youtube' ? ' on' : ''}`} onClick={() => setSource('youtube')}>
                      ▶️ YouTube (free)
                    </button>
                    <button type="button" role="radio" aria-checked={source === 'spotify'} className={`sg-filter${source === 'spotify' ? ' on' : ''}`} onClick={() => setSource('spotify')}>
                      🟢 Spotify Premium
                    </button>
                  </div>
                  {source === 'spotify' && spotify.status !== 'ready' && (
                    <div className="callout">
                      <p>
                        Connect your Spotify <b>Premium</b> account to play the full song here.{' '}
                        <Es text="Spotify solo permite reproducir canciones completas en otras apps con Premium." />
                      </p>
                      {spotify.error && <p className="feedback feedback--bad">{spotify.error}</p>}
                      <button
                        type="button"
                        className="btn"
                        disabled={spotify.status === 'connecting' || !session}
                        onClick={() => void startSpotifyLogin(session!.user.id, location.pathname).catch((e: Error) => setPlayerError(e.message))}
                      >
                        {spotify.status === 'connecting' ? 'Connecting…' : '🟢 Connect Spotify'}
                      </button>
                    </div>
                  )}
                  {source === 'spotify' && spotify.status === 'ready' && (
                    <p className="muted small">
                      ✅ Spotify connected (only in this tab, until you reload).{' '}
                      <button type="button" className="link-btn" onClick={disconnectSpotify}>
                        Disconnect
                      </button>
                    </p>
                  )}
                </>
              )}

              <button
                type="button"
                className="btn btn--block sg-start"
                disabled={!lines || busy || (source === 'spotify' && spotify.status !== 'ready')}
                onClick={() => void start()}
              >
                {busy ? 'Starting…' : lines ? (duel ? '⚔️ Start the battle' : '▶ Start') : loadError ? 'Lyrics not available' : 'Loading lyrics…'}
              </button>
            </div>
          )}
        </div>

        {phase === 'playing' && exercise && (
          <div className="sg-panel">
            <div className="sg-progress">
              <span>
                ✍️ {Object.keys(results).length}/{total}
              </span>
              <span>✅ {correct}</span>
              <span>⭐ {localScore}</span>
              <div className="progress-bar" aria-hidden="true">
                <span style={{ width: `${total ? (Object.keys(results).length / total) * 100 : 0}%` }} />
              </div>
            </div>
            {resyncing ? (
              <div className="callout sg-sync-tip">
                <p>
                  🎧 Listen… <b>when you hear a line, tap it</b> and the lyrics will follow the music. The song won't stop for gaps until you tap.
                </p>
                <Es block text="Escucha y, cuando oigas una línea, tócala: la letra se acomoda a la música. No se detiene en los espacios hasta que toques." />
                {exercise.lines[0] && current < 1 && (
                  <button type="button" className="btn btn--small" onClick={() => syncToLine(0)}>
                    🎤 The singing starts now
                  </button>
                )}
              </div>
            ) : needsSync && !synced ? (
              <div className="callout sg-sync-tip">
                <p>
                  ⚠️ This video is <b>{Math.round(Math.abs(lengthGap))} s {lengthGap > 0 ? 'longer' : 'shorter'}</b> than the lyrics (an intro, an outro or
                  a different cut), so the lyrics will be out of time. <b>When the singing starts, tap the first line</b> (or the line you hear).
                </p>
                <Es
                  block
                  text="El video dura distinto que la letra (tiene intro o final extra). Cuando empiece a cantar, toca la primera línea (o la que estás oyendo) y la letra se acomoda sola."
                />
                {exercise.lines[0] && (
                  <button type="button" className="btn btn--small" onClick={() => syncToLine(0)}>
                    🎤 The singing starts now
                  </button>
                )}
              </div>
            ) : (
              <p className="muted small sg-sync-hint">
                {syncNote || '👆 Tap a word to see it in Spanish (select several words for a phrase).'}{' '}
                {!syncNote && (
                  <button type="button" className="link-btn" onClick={startResync}>
                    🔧 Lyrics out of time? Fix it
                  </button>
                )}
              </p>
            )}
            <ol className="sg-lyrics" ref={lyricsBox} aria-label="Lyrics (tap the line you hear to sync)">
              {exercise.lines.map((line, i) => (
                <li
                  key={i}
                  data-line={i}
                  className={`sg-line sg-line--tap${i === current ? ' is-current' : ''}${i < current ? ' is-past' : ''}`}
                  role="button"
                  tabIndex={0}
                  title={syncMode ? 'Tap when you hear this line to sync the lyrics' : 'Tap a word to translate it'}
                  onClick={(e) => {
                    const t = syncMode ? null : tappedText(e, lyricsBox.current);
                    if (t) openPick(t, i);
                    else syncToLine(i);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      syncToLine(i);
                    }
                  }}
                >
                  {line.pieces.map((p, k) => {
                    if (p.kind === 'text')
                      return (
                        <span key={k}>
                          <TapWords text={p.text} />
                        </span>
                      );
                    const gap = exercise.gaps[p.gap];
                    if (!gap) return null;
                    const r = results[gap.index];
                    if (r)
                      return (
                        <span key={k} className={`sg-gap ${r.ok ? 'is-ok' : 'is-bad'}`}>
                          {!r.ok && r.typed && <s>{r.typed}</s>}{' '}
                          <span className="tw-w" data-tw="">
                            {gap.answer}
                          </span>
                        </span>
                      );
                    const active = activeGap?.index === gap.index;
                    return (
                      <span key={k} className={`sg-gap${active ? ' is-active' : ''}`} aria-label="missing word">
                        {gap.hint ? gap.hint + '_'.repeat(Math.max(2, gap.answer.length - 1)) : '_'.repeat(Math.max(3, gap.answer.length))}
                      </span>
                    );
                  })}
                </li>
              ))}
            </ol>

            {activeGap && (
              <div className={`sg-answer${waiting ? ' is-waiting' : ''}`}>
                <p className="sg-answer__label">{waiting ? '⏸ Your turn! What word is missing?' : 'Listen… fill the next gap when you hear it.'}</p>
                {activeGap.options ? (
                  <div className="sg-options">
                    {activeGap.options.map((o) => (
                      <button key={o} type="button" className="btn btn--ghost" onClick={() => answer(activeGap, o)}>
                        {o}
                      </button>
                    ))}
                  </div>
                ) : (
                  <form
                    className="sg-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (typed.trim()) answer(activeGap, typed);
                    }}
                  >
                    <input
                      ref={inputRef}
                      className="input sg-type"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      placeholder={activeGap.hint ? `${activeGap.hint}…` : 'Type the word'}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      maxLength={40}
                      aria-label="Missing word"
                    />
                    <button className="btn" type="submit" disabled={!typed.trim()}>
                      Check
                    </button>
                  </form>
                )}
                <div className="sg-row">
                  <button type="button" className="btn btn--small btn--ghost" onClick={rewind}>
                    ⏪ Listen again ({REWIND_SECONDS} s)
                  </button>
                  <button type="button" className="link-btn" onClick={() => answer(activeGap, '')}>
                    Skip this gap
                  </button>
                </div>
              </div>
            )}
            {flash && <p className={`feedback ${flash.ok ? 'feedback--ok' : 'feedback--bad'}`}>{flash.ok ? 'Nice! 🎉' : 'Not quite. Listen again later 👂'}</p>}
            {!activeGap && !ended && <p className="callout">All gaps done! Enjoy the rest of the song or press 🏁 See results.</p>}
            {pick ? (
              <TranslatePop pick={pick} dict={dict} onClose={closePick} />
            ) : (
              !syncMode && (
                <SelectionButton
                  text={selection}
                  onPick={(t) => {
                    const at = window.getSelection()?.anchorNode?.parentElement?.closest('[data-line]')?.getAttribute('data-line');
                    openPick(t, at ? Number(at) : Math.max(0, current));
                  }}
                />
              )
            )}
          </div>
        )}
      </div>

      {phase === 'done' && exercise && !duel && (
        <Results
          song={song}
          exercise={exercise}
          results={results}
          run={final}
          ranked={ranked}
          online={run.online}
          localScore={localScore}
          level={level}
          onAgain={() => {
            setPhase('setup');
            setExercise(null);
          }}
        />
      )}
    </div>
  );
}

function Results({
  song,
  exercise,
  results,
  run,
  ranked,
  online,
  localScore,
  level,
  onAgain,
}: {
  song: Song;
  exercise: Exercise;
  results: Record<number, Result>;
  run: SongRun | null;
  ranked: boolean;
  online: boolean;
  localScore: number;
  level: LevelId;
  onAgain: () => void;
}) {
  const total = exercise.gaps.length;
  const correct = exercise.gaps.filter((g) => results[g.index]?.ok).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const missed = exercise.gaps.filter((g) => !results[g.index]?.ok);
  const status = !ranked
    ? 'Practice only: custom songs are not ranked.'
    : !online
      ? 'Leaderboards need the online version of the app.'
      : !run
        ? 'Could not save this play on the server.'
        : run.ranked
          ? '🏆 Saved to the leaderboard!'
          : 'Not ranked: answer every gap and listen to at least half of the song.';

  return (
    <section className="card sg-results-card">
      <h2 className="section-title">
        {pct >= 90 ? '🌟 Amazing ear!' : pct >= 70 ? '🎉 Great job!' : pct >= 40 ? '👍 Good try!' : '💪 Keep practicing!'}
      </h2>
      <div className="stats">
        <div className="stat">
          <strong>
            {correct}/{total}
          </strong>
          <span>words</span>
        </div>
        <div className="stat">
          <strong>{pct}%</strong>
          <span>accuracy</span>
        </div>
        <div className="stat">
          <strong>{run?.score ?? localScore}</strong>
          <span>points</span>
        </div>
        {run && (
          <div className="stat">
            <strong>🔥 {run.best_streak}</strong>
            <span>best streak</span>
          </div>
        )}
      </div>
      <p className={run?.ranked ? 'feedback feedback--ok' : 'muted'}>{status}</p>
      {missed.length > 0 && (
        <>
          <h3>Words to practice</h3>
          <ul className="sg-missed">
            {missed.map((g) => (
              <li key={g.index}>
                <b>{g.answer}</b> <span className="muted">— “{exercise.lines[g.line]?.text}”</span>
              </li>
            ))}
          </ul>
          <p className="callout">
            🐛 These words are now bugs in <Link to="/repaso">Bug Hunt</Link>. Squash them to learn them for good!
          </p>
        </>
      )}
      <div className="sg-row">
        <button type="button" className="btn" onClick={onAgain}>
          🔁 Play again
        </button>
        <Link to="/canciones" className="btn btn--ghost">
          🎶 More songs
        </Link>
      </div>
      {ranked && online && <SongLeaderboard level={level} initialGenre={song.genre} refreshKey={run?.score ?? 0} />}
    </section>
  );
}
