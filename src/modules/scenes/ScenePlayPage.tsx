import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { SelectionButton, TapWords, TranslatePop, tappedText, useSelectionIn, useTapDict, type TapPick } from '../../components/translate/TapTranslate';
import { useMediaBugs } from '../../components/translate/useMediaBugs';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import type { SongRun } from '../songs/api';
import { buildExercise, checkAnswer, type Exercise, type Gap } from '../songs/gaps';
import { createYouTubePlayer, type MusicPlayer } from '../songs/players';
import '../songs/songs.css';
import { useSceneRun } from './api';
import { SCENES, findScene, sceneDifficulty, sceneStats, type Phrase, type Scene } from './catalog';
import { sceneGenreInfo } from './difficulty';
import { CUSTOM_ID, customToScene, readCustomScene, writeCustomScene, type CustomScene } from './custom';
import { SCENE_RULES } from './gaps';
import { readSceneLevel, readSceneSubtitles, writeSceneLevel, writeSceneSubtitles } from './prefs';
import { SceneLeaderboard } from './SceneLeaderboard';
import { SceneBars, SceneGenreChip, SceneTierBadge, sceneReasons } from './SceneView';
import type { DuelBinding } from '../pvp/binding';
import './scenes.css';

/** Seconds the "⏪" button goes back: a spoken line lasts ~2–4 s, so 5 s replays it with a lead-in. */
export const REWIND_SECONDS = 5;
/** Slower speed for hard lines (YouTube supports 0.25–2). */
export const SLOW_RATE = 0.75;

type Phase = 'setup' | 'playing' | 'done';
/** Watching without gaps: just the excerpt, or the whole official clip (for context). */
type Watch = 'excerpt' | 'full' | null;
interface Result {
  typed: string;
  ok: boolean;
}

export default function ScenePlayPage() {
  const { sceneId } = useParams();
  if (sceneId === CUSTOM_ID) return <CustomScenePage />;
  const scene = findScene(sceneId);
  if (!scene) {
    return (
      <div className="sg">
        <p className="callout">This scene doesn't exist.</p>
        <Link to="/escenas" className="btn">
          ← All scenes
        </Link>
      </div>
    );
  }
  return <ScenePlayer key={scene.id} scene={scene} />;
}

/** The learner's own video ("Your video" tab): practice only, with a sync offset they can fix by tapping a line. */
function CustomScenePage() {
  const navigate = useNavigate();
  const [custom, setCustom] = useState<CustomScene | null>(readCustomScene);
  const scene = useMemo(() => (custom ? customToScene(custom) : null), [custom]);
  if (!custom || !scene) {
    return (
      <div className="sg">
        <p className="callout">There is no video to practice yet. Paste a YouTube link and its transcript first.</p>
        <Link to="/escenas?tab=any" className="btn">
          🔗 Use your own video
        </Link>
      </div>
    );
  }
  const setOffset = (offset: number) => {
    const next = { ...custom, offset: Math.max(-600, Math.min(600, Math.round(offset * 10) / 10)) };
    writeCustomScene(next);
    setCustom(next);
  };
  return (
    <ScenePlayer
      key={custom.youtubeId}
      scene={scene}
      custom={{
        offset: custom.offset,
        setOffset,
        // The tapped line (index in the excerpt) is being said right now.
        tapLine: (i, now) => {
          const line = scene.lines[i];
          if (line) setOffset(custom.offset + (now - line.t));
        },
        edit: () => navigate('/escenas?tab=any'),
      }}
    />
  );
}

interface CustomControls {
  offset: number;
  setOffset: (s: number) => void;
  tapLine: (i: number, now: number) => void;
  edit: () => void;
}

/** Plays one scene. With `duel`, it is one side of a ranked PvP match (level, seed and scoring come from the match). */
export function ScenePlayer({ scene, duel, custom }: { scene: Scene; duel?: DuelBinding; custom?: CustomControls }) {
  /** Catalogue scenes count for the leaderboard; your own video is practice only. */
  const ranked = !custom;
  const { recordActivity, recordMedia } = useProgress();
  const soloRun = useSceneRun();
  const run = duel?.run ?? soloRun;
  const [level, setLevelState] = useState<LevelId>(() => duel?.level ?? readSceneLevel());
  const [phase, setPhase] = useState<Phase>('setup');
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [ended, setEnded] = useState(false);
  const [watch, setWatch] = useState<Watch>(null);
  const [subs, setSubsState] = useState(readSceneSubtitles);
  const [ready, setReady] = useState(false);
  const [clock, setClock] = useState(0);
  const [slow, setSlow] = useState(false);
  const [typed, setTyped] = useState('');
  const [flash, setFlash] = useState<Result | null>(null);
  const [final, setFinal] = useState<SongRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const [plays, setPlays] = useState(0);

  const host = useRef<HTMLDivElement>(null);
  const player = useRef<MusicPlayer | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef(results);
  resultsRef.current = results;
  const rewindRef = useRef<() => void>(() => undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  const selection = useSelectionIn(rootRef);
  const [pick, setPick] = useState<TapPick | null>(null);
  const pausedForPick = useRef(false);
  const glossary = useMemo(() => Object.fromEntries(scene.phrases.map((p) => [p.text, p.es])), [scene]);
  const dict = useTapDict(glossary);
  const toBugHunt = useMediaBugs('scene', custom ? scene.title : `${scene.show} · ${scene.title}`, dict);

  const difficulty = sceneDifficulty(scene);
  const stats = sceneStats(scene);
  const rule = SCENE_RULES[level];
  const g = sceneGenreInfo(scene.genre);

  const setLevel = (l: LevelId) => {
    writeSceneLevel(l);
    setLevelState(l);
  };

  // YouTube player up front, so "Start" can play inside the click (mobile autoplay rules).
  useEffect(() => {
    if (!host.current) return;
    let off = false;
    const el = host.current;
    void createYouTubePlayer(el, scene.youtubeId, {
      onReady: () => setReady(true),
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
  }, [scene.youtubeId]);

  // Official YouTube captions: on while watching (if the learner wants them), always off during the
  // exercise so they don't give the missing words away.
  const captionsOn = subs && phase !== 'playing';
  useEffect(() => {
    player.current?.setCaptions?.(captionsOn);
  }, [captionsOn, ready, watch]);

  const setSubs = (on: boolean) => {
    writeSceneSubtitles(on);
    setSubsState(on);
  };

  const activeGap: Gap | null = useMemo(() => exercise?.gaps.find((x) => !results[x.index]) ?? null, [exercise, results]);
  const answeredAll = !!exercise && exercise.gaps.every((x) => results[x.index]);

  // Sync loop: highlight the line being said, pause at the end of a line with a pending gap,
  // and stop at the end of the excerpt (the rest of the clip is not part of the exercise).
  useEffect(() => {
    if (phase !== 'playing' && !watch) return;
    const id = window.setInterval(() => {
      const p = player.current;
      if (!p) return;
      const now = p.time();
      if (watch) setClock(now);
      // The exercise and "watch the scene" stop at the end of the excerpt; "whole clip" plays to the end.
      if (now >= scene.end && p.playing() && watch !== 'full') {
        p.pause();
        setEnded(true);
        setWatch(null);
      }
      if (phase !== 'playing' || !exercise) return;
      let idx = -1;
      for (let i = 0; i < exercise.lines.length; i++) {
        if (exercise.lines[i]!.t <= now + 0.05) idx = i;
        else break;
      }
      setCurrent(idx);
      const pending = exercise.gaps.find((x) => !resultsRef.current[x.index]);
      if (pending && p.playing()) {
        const line = exercise.lines[pending.line];
        if (line && now >= line.end + 0.25) {
          p.pause();
          setWaiting(true);
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, watch, exercise, scene.end]);

  // ← key = go back a few seconds (except while typing).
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
    const r = ranked ? await run.finish() : null;
    setFinal(r);
    setPhase('done');
    setBusy(false);
    recordActivity();
    // Best accuracy per level, used by the lesson exams (catalogue scenes only).
    if (ranked && exercise && exercise.gaps.length) {
      const ok = exercise.gaps.filter((g) => resultsRef.current[g.index]?.ok).length;
      recordMedia('scene', scene.id, level, (ok / exercise.gaps.length) * 100);
    }
  }, [run, ranked, recordActivity, recordMedia, exercise, level, scene]);

  useEffect(() => {
    if (phase === 'playing' && ended && answeredAll) void finish();
  }, [phase, ended, answeredAll, finish]);

  const playFrom = (t: number, from = scene.start) => {
    const p = player.current;
    if (!p) return false;
    setEnded(false);
    setWaiting(false);
    p.setRate?.(slow ? SLOW_RATE : 1);
    p.seek(Math.max(from, t));
    p.play();
    return true;
  };

  /** Watch the excerpt without gaps first (as many times as you want). */
  const preview = () => {
    setPlayerError('');
    if (!playFrom(scene.start)) return setPlayerError('The video is still loading. Try again in a second.');
    setWatch('excerpt');
    setPlays((n) => n + 1);
  };

  /** The whole official clip from the beginning, with YouTube's own subtitles, so you know what happens around the scene. */
  const watchFull = () => {
    setPlayerError('');
    if (!playFrom(0, 0)) return setPlayerError('The video is still loading. Try again in a second.');
    setWatch('full');
  };

  const start = () => {
    setPlayerError('');
    setWatch(null);
    if (!playFrom(scene.start)) return setPlayerError('The video is still loading. Try again in a second.');
    setResults({});
    setFinal(null);
    setFlash(null);
    setTyped('');
    // The excerpt end works as an "end marker" so the last line ends with the scene.
    const ex = buildExercise([...scene.lines, { t: scene.end, text: '' }], level, duel?.seed ?? Math.floor(Math.random() * 2 ** 31), SCENE_RULES);
    setExercise(ex);
    setPhase('playing');
    if (ex.gaps.length && ranked) void run.start(scene.id, level, ex.gaps.length);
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
    const rest = (exercise.lines[gap.line]?.gaps ?? []).filter((i) => i !== gap.index && !resultsRef.current[i]);
    if (waiting && rest.length === 0) {
      window.setTimeout(
        () => {
          setWaiting(false);
          setFlash(null);
          if (!ended) player.current?.play();
        },
        ok ? 700 : 1600,
      );
    } else window.setTimeout(() => setFlash(null), 1200);
  };

  /** Repeat the line you have to complete (or the one being said). */
  const replayLine = () => {
    if (!exercise) return;
    const line = exercise.lines[activeGap ? activeGap.line : Math.max(0, current)];
    if (line) playFrom(line.t - 0.5);
  };

  const rewind = () => {
    const p = player.current;
    if (p) playFrom(p.time() - REWIND_SECONDS);
  };
  rewindRef.current = rewind;

  /** Text of line i as the learner sees it (open gaps hidden), so "translate the line" never gives an answer away. */
  const visibleLine = (i: number, inExercise: boolean) => {
    const line = exercise?.lines[i];
    if (!inExercise || !line) return scene.lines[i]?.text ?? '';
    return line.pieces.map((p) => (p.kind === 'text' ? p.text : resultsRef.current[p.gap] ? exercise!.gaps[p.gap]!.answer : '___')).join('');
  };

  /** Tap-to-translate anywhere in the dialogue: the video waits while the learner reads. */
  const openPick = (text: string, from: Element | null | undefined) => {
    const lineEl = from?.closest('[data-line]');
    const i = Number(lineEl?.getAttribute('data-line') ?? -1);
    const p = player.current;
    if (p?.playing() && !pick) {
      p.pause();
      pausedForPick.current = true;
    }
    setPick({ text, line: i >= 0 ? visibleLine(i, !!lineEl?.closest('.sc-exercise')) : undefined });
  };
  const closePick = () => {
    setPick(null);
    if (pausedForPick.current) {
      pausedForPick.current = false;
      if (!waiting && !ended) player.current?.play();
    }
  };
  const onRootClick = (e: React.MouseEvent) => {
    const t = tappedText(e, rootRef.current);
    if (t) openPick(t, e.target as Element);
  };

  const restartScene = () => {
    playFrom(scene.start);
    setPlays((n) => n + 1);
  };

  const toggleSlow = () => {
    const next = !slow;
    setSlow(next);
    player.current?.setRate?.(next ? SLOW_RATE : 1);
  };

  const togglePlay = () => {
    const p = player.current;
    if (!p) return;
    if (p.playing()) p.pause();
    else if (ended) restartScene();
    else {
      setWaiting(false);
      p.play();
    }
  };

  const correct = Object.values(results).filter((r) => r.ok).length;
  const total = exercise?.gaps.length ?? 0;
  const localScore = useMemo(() => {
    if (!exercise) return 0;
    let s = 0;
    let streak = 0;
    for (const x of exercise.gaps) {
      const r = results[x.index];
      if (!r) continue;
      if (r.ok) {
        streak++;
        s += Math.round(rule.points * (1 + difficulty.score / 100)) + 5 * Math.min(streak - 1, 10);
      } else streak = 0;
    }
    return s;
  }, [exercise, results, difficulty.score, rule.points]);

  const repeatButtons = (
    <>
      <button type="button" className="btn btn--small btn--ghost" onClick={replayLine} title="Listen to the line again">
        ⟲ Repeat line
      </button>
      <button type="button" className="btn btn--small btn--ghost" onClick={rewind} title={`Go back ${REWIND_SECONDS} seconds (key: ←)`}>
        ⏪ {REWIND_SECONDS} s
      </button>
      <button type="button" className="btn btn--small btn--ghost" onClick={restartScene} title="Watch the whole scene again">
        🔁 Scene
      </button>
      <button type="button" className={`btn btn--small btn--ghost${slow ? ' is-on' : ''}`} aria-pressed={slow} onClick={toggleSlow} title="Play slower">
        🐢 {slow ? `${SLOW_RATE}×` : 'Slow'}
      </button>
    </>
  );

  return (
    <div className="sg sg-play sc" ref={rootRef} onClick={onRootClick}>
      <nav className="breadcrumb">
        <Link to="/escenas">🎬 Scene Practice</Link> / <span>{custom ? '🔗 Your video' : scene.show}</span>
      </nav>
      <header className="sg-play__head">
        <div>
          <h1>{scene.title}</h1>
          {custom ? (
            <p className="muted">
              🔗 {scene.channel} · <SceneGenreChip genre={scene.genre} /> · practice only (not ranked)
            </p>
          ) : (
            <p className="muted">
              {scene.show}{scene.year ? ` (${scene.year})` : ''} · {scene.kind === 'series' ? '📺 Series' : '🎞️ Movie'} · <SceneGenreChip genre={scene.genre} />
              {scene.tech && <span className="sg-chip">🤖 tech</span>}
            </p>
          )}
        </div>
        <SceneTierBadge d={difficulty} />
      </header>
      {duel?.panel}

      <div className="sg-play__grid">
        <div className="sg-stage">
          <div className="sg-video" ref={host} />
          <p className="muted small">
            {custom ? 'Video by' : 'Official clip by'} {scene.channel} · we play {fmt(scene.start)}–{fmt(scene.end)}
          </p>
          {playerError && (
            <p className="feedback feedback--bad">
              {playerError}{' '}
              <a href={`https://www.youtube.com/watch?v=${scene.youtubeId}&t=${Math.floor(scene.start)}s`} target="_blank" rel="noreferrer noopener">
                Open on YouTube
              </a>
            </p>
          )}

          {phase === 'playing' && (
            <div className="sg-controls">
              <button type="button" className="btn btn--small" onClick={togglePlay}>
                {playing ? '⏸ Pause' : '▶ Play'}
              </button>
              {repeatButtons}
              {answeredAll && (
                <button type="button" className="btn btn--small btn--ok" onClick={() => void finish()} disabled={busy}>
                  🏁 See results
                </button>
              )}
            </div>
          )}

          {phase === 'setup' && (
            <div className="card sg-setup">
              <h2 className="section-title">Why is it {difficulty.tier === 'easy' ? 'easy' : difficulty.tier === 'medium' ? 'medium' : 'hard'}?</h2>
              <p className="sg-card__why">{sceneReasons(stats, difficulty, scene.accentName).join(' · ')}</p>
              {scene.note && <p className="muted">{scene.note}</p>}
              {custom && <CustomSync scene={scene} custom={custom} />}
              <SceneBars d={difficulty} />
              <p className="muted small">
                {g.emoji} {g.label}: <Es text={g.es} /> · Good from <b>{difficulty.level.toUpperCase()}</b>
              </p>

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
                {rule.maxGaps} gaps. The scene pauses at each gap until you answer. You can repeat any line as many times as you need.
              </p>
              <Es block text="Puedes repetir la frase, retroceder 5 segundos (tecla ←), ver la escena otra vez o ponerla más lenta todas las veces que quieras." />
              <p className="muted small">
                Lost? Watch the <b>whole clip</b> first, with subtitles: you see everything that is said before and after the scene. Subtitles are hidden during the exercise.
              </p>
              <Es block text="¿Te pierdes? Mira el clip completo con subtítulos antes del ejercicio: verás todo lo que se dice antes y después de la escena. Los subtítulos son los oficiales de YouTube y se ocultan durante el ejercicio." />
              <div className="sg-row">
                <button type="button" className="btn btn--ghost" onClick={preview} disabled={watch === 'excerpt'}>
                  👀 {plays ? 'Watch again' : 'Watch first'} (no gaps)
                </button>
                <button type="button" className="btn btn--ghost" onClick={watchFull} disabled={watch === 'full'} title="The whole official clip from the start, with subtitles">
                  📺 Whole clip
                </button>
                <SubtitlesSwitch on={subs} onChange={setSubs} />
                <button type="button" className={`btn btn--ghost${slow ? ' is-on' : ''}`} aria-pressed={slow} onClick={toggleSlow}>
                  🐢 {slow ? `Slow ${SLOW_RATE}×` : 'Normal speed'}
                </button>
              </div>
              <button type="button" className="btn btn--block sg-start" onClick={start}>
                {duel ? '⚔️ Start the battle' : '▶ Start the exercise'}
              </button>
            </div>
          )}
        </div>

        {phase === 'setup' && watch && (
          <WatchPanel scene={scene} clock={clock} watch={watch} subs={subs} onTap={custom ? (i) => custom.tapLine(i, player.current?.time() ?? clock) : undefined} />
        )}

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
            <p className="muted small tw-hint">👆 Tap a word to see it in Spanish (select several words for a phrase).</p>
            <ol className="sg-lyrics sc-exercise" aria-label="Dialogue">
              {exercise.lines.map((line, i) => (
                <li key={i} data-line={i} className={`sg-line${i === current ? ' is-current' : ''}${i < current ? ' is-past' : ''}`}>
                  {scene.lines[i]?.who && <small className="sc-who">{scene.lines[i]!.who}</small>}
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
                    return (
                      <span key={k} className={`sg-gap${activeGap?.index === gap.index ? ' is-active' : ''}`} aria-label="missing word">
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
                  {repeatButtons}
                  <button type="button" className="link-btn" onClick={() => answer(activeGap, '')}>
                    Skip this gap
                  </button>
                </div>
              </div>
            )}
            {flash && <p className={`feedback ${flash.ok ? 'feedback--ok' : 'feedback--bad'}`}>{flash.ok ? 'Nice! 🎉' : 'Not quite. Listen again later 👂'}</p>}
            {!activeGap && !ended && <p className="callout">All gaps done! Watch the end of the scene or press 🏁 See results.</p>}
          </div>
        )}
      </div>

      {phase === 'done' && exercise && !duel && (
        <Results
          ranked={ranked}
          scene={scene}
          exercise={exercise}
          results={results}
          run={final}
          online={run.online}
          localScore={localScore}
          level={level}
          onAgain={() => {
            setPhase('setup');
            setExercise(null);
          }}
          onWatch={restartScene}
          onWatchFull={watchFull}
          onPhrase={(text, line, ok) => toBugHunt(text, line, ok)}
        />
      )}
      <div onClick={(e) => e.stopPropagation()}>
        {pick ? (
          <TranslatePop pick={pick} dict={dict} onClose={closePick} />
        ) : (
          <SelectionButton text={selection} onPick={(t) => openPick(t, window.getSelection()?.anchorNode?.parentElement)} />
        )}
      </div>
    </div>
  );
}

/** Your own video: the part we play, and how to fix it if the words come early or late. */
function CustomSync({ scene, custom }: { scene: Scene; custom: CustomControls }) {
  const o = custom.offset;
  return (
    <div className="callout sc-sync">
      <p>
        <b>Your video.</b> We play {fmt(scene.start)}–{fmt(scene.end)} ({scene.lines.length} lines). The intro is skipped.{' '}
        <button type="button" className="link-btn" onClick={custom.edit}>
          ✏️ Change the part
        </button>
      </p>
      <p className="muted small">
        Words early or late? Press 📺 <b>Whole clip</b> and tap a line on the right the moment you hear it. Or move them:
      </p>
      <div className="sg-row">
        <button type="button" className="btn btn--small btn--ghost" onClick={() => custom.setOffset(o - 0.5)}>
          −0.5 s
        </button>
        <span className="sg-chip" title="Sync offset">
          {o === 0 ? 'in sync' : `${o > 0 ? '+' : ''}${o.toFixed(1)} s`}
        </span>
        <button type="button" className="btn btn--small btn--ghost" onClick={() => custom.setOffset(o + 0.5)}>
          +0.5 s
        </button>
        {o !== 0 && (
          <button type="button" className="link-btn" onClick={() => custom.setOffset(0)}>
            reset
          </button>
        )}
      </div>
      <Es
        block
        text="Si las palabras salen antes o después que el audio (por ejemplo, subtítulos de otra versión del video), mira el clip completo y toca una línea justo cuando la escuches."
      />
    </div>
  );
}

/** While watching without gaps: the scene's lines follow the video; outside the excerpt, YouTube's subtitles do the job. */
function WatchPanel({ scene, clock, watch, subs, onTap }: { scene: Scene; clock: number; watch: Exclude<Watch, null>; subs: boolean; onTap?: (i: number) => void }) {
  const inScene = clock >= scene.start - 0.5 && clock <= scene.end;
  let current = -1;
  scene.lines.forEach((l, i) => {
    if (l.t <= clock + 0.05) current = i;
  });
  return (
    <div className="sg-panel sc-watch" aria-live="polite">
      <p className={`sc-watch__where${inScene ? ' is-in' : ''}`}>
        {inScene ? '🎯 This is the part of the exercise' : clock < scene.start ? `⏳ Before the scene (it starts at ${fmt(scene.start)})` : '✅ After the scene'}
      </p>
      {!inScene && (
        <p className="muted small">
          {subs ? 'Read the subtitles on the video to follow the story.' : 'Turn on 💬 Subtitles to read everything that is said.'}
          {watch === 'full' && ' The whole clip plays to the end.'}
        </p>
      )}
      {onTap ? (
        <p className="muted small">🎯 Tap a line the moment you hear it to sync the words with the video.</p>
      ) : (
        <p className="muted small tw-hint">👆 Tap a word to see it in Spanish.</p>
      )}
      <ol className="sg-lyrics" aria-label="Dialogue of the scene">
        {scene.lines.map((l, i) => (
          <li key={i} data-line={i} className={`sg-line${inScene && i === current ? ' is-current' : ''}${inScene && i < current ? ' is-past' : ''}`}>
            {onTap ? (
              <button type="button" className="sc-tap" onClick={() => onTap(i)} title="I hear this line now">
                {l.text}
              </button>
            ) : (
              <>
                {l.who && <small className="sc-who">{l.who}</small>} <TapWords text={l.text} />
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function SubtitlesSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className={`btn btn--ghost${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => onChange(!on)} title="Official YouTube subtitles while you watch (hidden during the exercise)">
      💬 Subtitles {on ? 'on' : 'off'}
    </button>
  );
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Results({
  ranked,
  scene,
  exercise,
  results,
  run,
  online,
  localScore,
  level,
  onAgain,
  onWatch,
  onWatchFull,
  onPhrase,
}: {
  ranked: boolean;
  scene: Scene;
  exercise: Exercise;
  results: Record<number, Result>;
  run: SongRun | null;
  online: boolean;
  localScore: number;
  level: LevelId;
  onAgain: () => void;
  onWatch: () => void;
  onWatchFull: () => void;
  onPhrase?: (text: string, line: string, ok: boolean) => void;
}) {
  const total = exercise.gaps.length;
  const correct = exercise.gaps.filter((x) => results[x.index]?.ok).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const missed = exercise.gaps.filter((x) => !results[x.index]?.ok);
  const status = !ranked
    ? 'Practice only: your own videos are not ranked.'
    : !online
    ? 'Leaderboards need the online version of the app.'
    : !run
      ? 'Could not save this play on the server.'
      : run.ranked
        ? '🏆 Saved to the leaderboard!'
        : 'Not ranked: answer every gap and watch at least half of the scene.';

  return (
    <section className="card sg-results-card">
      <h2 className="section-title">{pct >= 90 ? '🌟 Amazing ear!' : pct >= 70 ? '🎉 Great job!' : pct >= 40 ? '👍 Good try!' : '💪 Keep practicing!'}</h2>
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
            {missed.map((x) => (
              <li key={x.index}>
                <b>{x.answer}</b> <span className="muted">— “{exercise.lines[x.line]?.text}”</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {(missed.length > 0 || scene.phrases.length > 0) && (
        <p className="callout">🐛 Every word or phrase you miss here becomes a bug in <Link to="/repaso">Bug Hunt</Link>. Squash them to learn them for good!</p>
      )}
      <PhraseQuiz scene={scene} onAnswer={onPhrase} />
      <details className="sc-transcript">
        <summary>📜 Show the full excerpt</summary>
        <ol>
          {scene.lines.map((l, i) => (
            <li key={i} data-line={i}>
              {l.who && <small className="sc-who">{l.who}</small>} <TapWords text={l.text} />
            </li>
          ))}
        </ol>
      </details>
      <div className="sg-row">
        <button type="button" className="btn" onClick={onAgain}>
          🔁 Play again
        </button>
        <button type="button" className="btn btn--ghost" onClick={onWatch}>
          👀 Watch the scene again
        </button>
        <button type="button" className="btn btn--ghost" onClick={onWatchFull}>
          📺 Whole clip with subtitles
        </button>
        <Link to={ranked ? '/escenas' : '/escenas?tab=any'} className="btn btn--ghost">
          {ranked ? '🎬 More scenes' : '🔗 Another video'}
        </Link>
      </div>
      {online && ranked && <SceneLeaderboard level={level} initialGenre={scene.genre} refreshKey={run?.score ?? 0} />}
    </section>
  );
}

/** "What does it mean?" for the useful phrases of the scene (practice only, not ranked). */
export function PhraseQuiz({ scene, onAnswer }: { scene: Scene; onAnswer?: (text: string, line: string, ok: boolean) => void }) {
  const questions = useMemo(() => {
    const others = SCENES.flatMap((s) => s.phrases).filter((p) => !scene.phrases.some((q) => q.text === p.text));
    return scene.phrases.map((p, i) => {
      const pool = others.length >= 2 ? others : FALLBACK_MEANINGS;
      const wrong = [pool[(i * 7 + 3) % pool.length]!, pool[(i * 13 + 5) % pool.length]!].filter((w, k, a) => w.meaning !== p.meaning && a.findIndex((x) => x.meaning === w.meaning) === k);
      const options = [p, ...wrong].sort((a, b) => (a.meaning < b.meaning ? -1 : 1));
      return { phrase: p, options };
    });
  }, [scene]);
  const [picked, setPicked] = useState<Record<number, string>>({});
  if (!questions.length) return null;
  const right = questions.filter((q, i) => picked[i] === q.phrase.meaning).length;
  return (
    <section className="sc-phrases" aria-label="Useful phrases">
      <h3>💬 Useful phrases from this scene</h3>
      <Es block text="Elige qué significa cada expresión. No cuenta para el ranking: es para aprender frases reales." />
      <ol>
        {questions.map((q, i) => (
          <li key={q.phrase.text}>
            <p>
              <b>“{q.phrase.text}”</b>
            </p>
            <div className="sg-options">
              {q.options.map((o) => {
                const chosen = picked[i];
                const state = !chosen ? '' : o.meaning === q.phrase.meaning ? ' is-right' : chosen === o.meaning ? ' is-wrong' : '';
                return (
                  <button key={o.meaning} type="button" className={`btn btn--ghost sc-opt${state}`} disabled={!!chosen} onClick={() => {
                      setPicked((x) => ({ ...x, [i]: o.meaning }));
                      const line = scene.lines.find((l) => l.text.toLowerCase().includes(q.phrase.text.toLowerCase()))?.text ?? q.phrase.text;
                      onAnswer?.(q.phrase.text, line, o.meaning === q.phrase.meaning);
                    }}>
                    {o.meaning}
                  </button>
                );
              })}
            </div>
            {picked[i] && <Es text={q.phrase.es} />}
          </li>
        ))}
      </ol>
      {Object.keys(picked).length === questions.length && (
        <p className="feedback feedback--ok">
          {right}/{questions.length} phrases right.
        </p>
      )}
    </section>
  );
}

const FALLBACK_MEANINGS: Phrase[] = [
  { text: '', meaning: 'To leave quickly', es: '' },
  { text: '', meaning: 'To be very tired', es: '' },
  { text: '', meaning: 'To agree with someone', es: '' },
];
