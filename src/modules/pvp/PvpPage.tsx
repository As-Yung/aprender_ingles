import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { useAuth } from '../../core/auth/AuthContext';
import { useOnlineClient } from '../arcade/api';
import { findScene } from '../scenes/catalog';
import { SCENE_GENRES } from '../scenes/difficulty';
import { readSceneLevel, writeSceneLevel } from '../scenes/prefs';
import { ScenePlayer } from '../scenes/ScenePlayPage';
import { findSong } from '../songs/catalog';
import { GENRES } from '../songs/difficulty';
import { readSongLevel, writeSongLevel } from '../songs/prefs';
import { SongPlayer } from '../songs/SongPlayPage';
import '../songs/songs.css';
import {
  emotesSince,
  leaderboard,
  matchForfeit,
  matchSync,
  myMatches,
  myStats,
  PvpError,
  queueCounts,
  queueJoin,
  queueLeave,
  queuePoll,
  sendEmote,
  sendSticker,
  sides,
  useMatchRun,
  watchMatch,
  type PvpBoardRow,
  type PvpEmote,
  type PvpMatch,
  type PvpMode,
  type PvpStats,
  type QueueCount,
} from './api';
import { emoteInfo, useEmotes } from './emotes';
import { isPlacement, PLACEMENT_GAMES, rankFor } from './tiers';
import './pvp.css';
import { StickerBar } from '../rewards/StickerBar';
import { PlayerLink } from '../profile/PlayerLink';

const MODES: { id: PvpMode; label: string; emoji: string; noun: string }[] = [
  { id: 'song', label: 'Songs', emoji: '🎵', noun: 'song' },
  { id: 'scene', label: 'Scenes', emoji: '🎬', noun: 'scene' },
];

const genresFor = (mode: PvpMode) => (mode === 'song' ? GENRES : SCENE_GENRES).map((g) => ({ id: g.id as string, label: g.label, emoji: g.emoji }));
const itemTitle = (m: Pick<PvpMatch, 'mode' | 'item'>) => {
  if (m.mode === 'song') {
    const s = findSong(m.item);
    return s ? `${s.title} · ${s.artist}` : m.item;
  }
  const s = findScene(m.item);
  return s ? `${s.title} · ${s.show}` : m.item;
};

export default function PvpPage() {
  const client = useOnlineClient();
  const { session } = useAuth();
  if (!client || !session) {
    return (
      <div className="sg pvp">
        <h1>⚔️ Ranked battles</h1>
        <p className="callout">Ranked battles only work on the published site (they need the game server and other players).</p>
        <Link to="/canciones" className="btn btn--ghost">
          ← Sing &amp; Learn
        </Link>
      </div>
    );
  }
  return <Arena client={client} me={session.user.id} />;
}

function Arena({ client, me }: { client: SupabaseClient; me: string }) {
  const [params, setParams] = useSearchParams();
  const mode: PvpMode = params.get('mode') === 'scene' ? 'scene' : 'song';
  const [match, setMatch] = useState<PvpMatch | null>(null);
  const [checked, setChecked] = useState(false);

  // Back to a running match after a reload.
  useEffect(() => {
    let off = false;
    queuePoll(client)
      .then((m) => !off && m && setMatch(m))
      .catch(() => undefined)
      .finally(() => !off && setChecked(true));
    return () => {
      off = true;
    };
  }, [client]);

  if (match) return <MatchView key={match.id} client={client} me={me} initial={match} onExit={() => setMatch(null)} />;
  if (!checked) return <p className="muted">Loading…</p>;
  return <Lobby client={client} mode={mode} onMode={(m) => setParams({ mode: m }, { replace: true })} onMatch={setMatch} />;
}

/* ===================================================================== */
/* Lobby: rank, matchmaking, ladder, history                              */
/* ===================================================================== */

function Lobby({ client, mode, onMode, onMatch }: { client: SupabaseClient; mode: PvpMode; onMode: (m: PvpMode) => void; onMatch: (m: PvpMatch) => void }) {
  const [level, setLevelState] = useState<LevelId>(() => (mode === 'song' ? readSongLevel() : readSceneLevel()));
  const [genre, setGenre] = useState('any');
  const [searching, setSearching] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<PvpStats | null>(null);
  const [board, setBoard] = useState<PvpBoardRow[] | null>(null);
  const [history, setHistory] = useState<PvpMatch[]>([]);
  const [counts, setCounts] = useState<QueueCount[]>([]);
  const [now, setNow] = useState(Date.now());
  const searchingRef = useRef(false);
  const info = MODES.find((m) => m.id === mode)!;

  useEffect(() => {
    setLevelState(mode === 'song' ? readSongLevel() : readSceneLevel());
    setGenre('any');
  }, [mode]);

  const setLevel = (l: LevelId) => {
    if (mode === 'song') writeSongLevel(l);
    else writeSceneLevel(l);
    setLevelState(l);
  };

  useEffect(() => {
    let off = false;
    setStats(null);
    setBoard(null);
    myStats(client, mode).then((s) => !off && setStats(s), () => undefined);
    leaderboard(client, mode).then(
      (b) => !off && setBoard(b),
      () => !off && setBoard([]),
    );
    myMatches(client, mode).then((h) => !off && setHistory(h), () => undefined);
    return () => {
      off = true;
    };
  }, [client, mode]);

  // Who is searching right now (refreshed every 10 s).
  useEffect(() => {
    let off = false;
    const load = () => queueCounts(client).then((c) => !off && setCounts(c), () => undefined);
    void load();
    const t = window.setInterval(load, 10_000);
    return () => {
      off = true;
      window.clearInterval(t);
    };
  }, [client]);

  // Searching: poll every 2 s until paired.
  useEffect(() => {
    if (searching === null) return;
    searchingRef.current = true;
    let off = false;
    const tick = window.setInterval(() => {
      setNow(Date.now());
      queuePoll(client).then(
        (m) => {
          if (!off && m) {
            setSearching(null);
            onMatch(m);
          }
        },
        (e: unknown) => {
          if (!off && e instanceof PvpError && e.code === 'not_queued') {
            setSearching(null);
            setError('The search stopped. Try again.');
          }
        },
      );
    }, 2000);
    return () => {
      off = true;
      window.clearInterval(tick);
    };
  }, [searching, client, onMatch]);

  // Leaving the page stops the search.
  useEffect(
    () => () => {
      if (searchingRef.current) void queueLeave(client).catch(() => undefined);
    },
    [client],
  );

  const find = async () => {
    setError('');
    try {
      const m = await queueJoin(client, mode, level, genre);
      if (m) onMatch(m);
      else {
        setSearching(Date.now());
        setNow(Date.now());
      }
    } catch (e) {
      setError(e instanceof PvpError ? e.message : 'Could not start the search.');
    }
  };

  const cancel = () => {
    setSearching(null);
    searchingRef.current = false;
    void queueLeave(client).catch(() => undefined);
  };

  const waited = searching ? Math.floor((now - searching) / 1000) : 0;
  const here = (l: LevelId) => counts.find((c) => c.mode === mode && c.level === l)?.players ?? 0;
  const rank = stats ? rankFor(stats.rating) : null;

  return (
    <div className="sg pvp">
      <section className="hero sg-hero">
        <p className="eyebrow">Ranked PvP</p>
        <h1>⚔️ Ranked battles</h1>
        <p className="hero__lead">
          Face another learner on the same {info.noun}, at the same time. You both get exactly the same gaps; the server keeps the score. Win to climb from
          Bronze to Master. A new season starts every month.
        </p>
        <Es
          block
          text="Compites contra otra persona en la misma canción o escena, al mismo tiempo. Los dos tienen los mismos huecos; el servidor cuenta los puntos. Gana para subir de liga (de Bronce a Maestro). Cada mes empieza una temporada nueva."
        />
        <div className="tabs" role="tablist" aria-label="Battle type">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className={`tab${mode === m.id ? ' is-active' : ''}`}
              disabled={searching !== null}
              onClick={() => onMode(m.id)}
            >
              {m.emoji} {m.label}
            </button>
          ))}
        </div>
      </section>

      <div className="pvp-top">
        <section className="card pvp-rank" aria-label="Your rank">
          {!stats && <p className="muted">Loading your rank…</p>}
          {stats && rank && (
            <>
              <p className="eyebrow">
                Season {stats.season} · {info.emoji} {info.label}
              </p>
              {isPlacement(stats.games) ? (
                <>
                  <p className="pvp-rank__tier">🎯 Placement</p>
                  <p className="muted">
                    Play {PLACEMENT_GAMES - stats.games} more match{PLACEMENT_GAMES - stats.games === 1 ? '' : 'es'} to get your tier. Rating {stats.rating}.
                  </p>
                </>
              ) : (
                <>
                  <p className={`pvp-rank__tier pvp-tier--${rank.tier.id}`}>{rank.label}</p>
                  <div className="progress-bar" aria-label={`Progress to the next division: ${rank.progress}%`}>
                    <span style={{ width: `${rank.progress}%` }} />
                  </div>
                  <p className="muted small">
                    Rating <b>{stats.rating}</b>
                    {rank.next ? ` · next division at ${rank.next}` : ' · top tier!'} · best {stats.peak}
                  </p>
                </>
              )}
              <p className="pvp-rank__record">
                <span>✅ {stats.wins} W</span> <span>❌ {stats.losses} L</span> <span>🤝 {stats.draws} D</span>
                {stats.win_streak >= 2 && <span>🔥 {stats.win_streak} in a row</span>}
                {stats.rank && (
                  <span>
                    #{stats.rank} of {stats.players}
                  </span>
                )}
              </p>
            </>
          )}
        </section>

        <section className="card pvp-find" aria-labelledby="pvp-find-title">
          <h2 id="pvp-find-title" className="section-title">
            Find a match
          </h2>
          <p className="muted small">Your level</p>
          <div className="sg-levels sg-levels--small" role="radiogroup" aria-label="Level">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={level === l.id}
                className={`sg-level${level === l.id ? ' on' : ''}`}
                disabled={searching !== null}
                onClick={() => setLevel(l.id)}
              >
                <b>{l.name}</b>
                <small>{here(l.id) ? `${here(l.id)} searching` : ' '}</small>
              </button>
            ))}
          </div>
          <p className="muted small">Genre</p>
          <div className="sg-filters" role="radiogroup" aria-label="Genre">
            {[{ id: 'any', label: 'Any genre', emoji: '🎲' }, ...genresFor(mode)].map((g) => (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={genre === g.id}
                className={`sg-filter${genre === g.id ? ' on' : ''}`}
                disabled={searching !== null}
                onClick={() => setGenre(g.id)}
              >
                {g.emoji} {g.label}
              </button>
            ))}
          </div>
          <p className="muted small">
            We look for someone at your level and genre with a similar rating. After 20 s we also look one level up or down; the match then uses the easier
            level. “Any genre” finds a rival faster.
          </p>
          {error && <p className="feedback feedback--bad">{error}</p>}
          {searching === null ? (
            <button type="button" className="btn btn--block sg-start" onClick={() => void find()}>
              ⚔️ Find an opponent
            </button>
          ) : (
            <div className="pvp-searching" role="status">
              <span className="pvp-radar" aria-hidden="true" />
              <p>
                <b>Searching for a rival…</b> {waited} s
                <br />
                <span className="muted small">
                  {waited < 20 ? `Level ${level.toUpperCase()} only.` : 'Also looking one level up or down.'} Keep this page open.
                </span>
              </p>
              <button type="button" className="btn btn--ghost btn--small" onClick={cancel}>
                Cancel
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="pvp-ladder">
        <h2 id="pvp-ladder" className="section-title">
          🏆 Season ladder · {info.label}
        </h2>
        {!board && <p className="muted">Loading…</p>}
        {board && board.length === 0 && <p className="muted">No ranked matches this season yet. Be the first! ⚔️</p>}
        {board && board.length > 0 && (
          <table className="sg-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Player</th>
                <th scope="col">Tier</th>
                <th scope="col">Rating</th>
                <th scope="col">W / L / D</th>
              </tr>
            </thead>
            <tbody>
              {board.map((r) => (
                <tr key={`${r.rank}-${r.username}`} className={r.is_me ? 'me' : ''}>
                  <td>{['🥇', '🥈', '🥉'][r.rank - 1] ?? r.rank}</td>
                  <td>
                    <PlayerLink name={r.username} />
                    {r.is_me && ' (you)'}
                  </td>
                  <td>{isPlacement(r.games) ? '🎯 Placement' : rankFor(r.rating).label}</td>
                  <td>{r.rating}</td>
                  <td>
                    {r.wins} / {r.losses} / {r.draws}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {history.length > 0 && (
        <section className="card" aria-labelledby="pvp-history">
          <h2 id="pvp-history" className="section-title">
            Your last matches
          </h2>
          <ul className="pvp-history">
            {history.map((h) => (
              <HistoryRow key={h.id} m={h} />
            ))}
          </ul>
        </section>
      )}

      <details className="card">
        <summary className="section-title">How ranked battles work</summary>
        <ul>
          <li>The server picks a {info.noun} of your genre whose difficulty fits the level. Explicit songs are never picked.</li>
          <li>Both players get the same gaps. Each one plays at their own pace (you can repeat lines as usual).</li>
          <li>Points are the same as in the leaderboards: harder {info.noun}s and answer streaks give more points.</li>
          <li>Highest score wins. If your rival stops playing for 2½ minutes after you finish, the match ends with the current scores.</li>
          <li>Same score = 🤝 draw (empate): 0 rating points for both. The next match won’t repeat the same {info.noun}.</li>
          <li>Win against a stronger rival = more rating. Your first {PLACEMENT_GAMES} matches are placement matches.</li>
          <li>Tiers: 🥉 Bronze · 🥈 Silver (1100) · 🥇 Gold (1250) · 💠 Platinum (1400) · 💎 Diamond (1550) · 👑 Master (1700).</li>
          <li>Each month a new season starts: your rating moves halfway back to 1000.</li>
        </ul>
      </details>
    </div>
  );
}

function HistoryRow({ m }: { m: PvpMatch }) {
  const { session } = useAuth();
  const me = session?.user.id ?? '';
  const { me: you, rival } = sides(m, me);
  const res = m.winner === null ? 'draw' : m.winner === me ? 'win' : 'loss';
  return (
    <li className={`pvp-history__row is-${res}`}>
      <b>{res === 'win' ? '✅ Win' : res === 'loss' ? '❌ Loss' : '🤝 Draw · Empate'}</b>
      <span>
        vs <PlayerLink name={rival.name} /> · {you.score}–{rival.score}
      </span>
      <span className="muted small">{itemTitle(m)}</span>
      {you.delta !== null && <span className={you.delta >= 0 ? 'pvp-up' : 'pvp-down'}>{you.delta >= 0 ? `+${you.delta}` : you.delta}</span>}
    </li>
  );
}

/* ===================================================================== */
/* Match                                                                  */
/* ===================================================================== */

interface Bubble {
  key: number;
  emote: string;
  mine: boolean;
}

function MatchView({ client, me, initial, onExit }: { client: SupabaseClient; me: string; initial: PvpMatch; onExit: () => void }) {
  const [match, setMatchState] = useState<PvpMatch>(initial);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [now, setNow] = useState(Date.now());
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [emoteError, setEmoteError] = useState('');
  const lastEmote = useRef(0);
  const seen = useRef(new Set<number>());

  // A finished match never goes back to "active" (events can arrive out of order).
  const setMatch = useCallback((m: PvpMatch) => {
    setMatchState((prev) => (prev.status === 'finished' && m.status !== 'finished' ? prev : m));
  }, []);

  const showEmote = useCallback(
    (e: PvpEmote) => {
      if (seen.current.has(e.id)) return;
      seen.current.add(e.id);
      lastEmote.current = Math.max(lastEmote.current, e.id);
      const b = { key: e.id, emote: e.emote, mine: e.sender === me };
      setBubbles((list) => [...list.slice(-3), b]);
      window.setTimeout(() => setBubbles((list) => list.filter((x) => x.key !== b.key)), 3500);
    },
    [me],
  );

  useEffect(() => {
    const ch = watchMatch(client, initial.id, setMatch, showEmote);
    // Fallback while realtime is slow: sync every 4 s (this also ends the match when it's time).
    const t = window.setInterval(() => {
      setNow(Date.now());
      matchSync(client, initial.id).then(setMatch, () => undefined);
      emotesSince(client, initial.id, lastEmote.current).then((list) => list.forEach(showEmote), () => undefined);
    }, 4000);
    return () => {
      window.clearInterval(t);
      void client.removeChannel(ch);
    };
  }, [client, initial.id, setMatch, showEmote]);

  const run = useMatchRun(client, initial.id, setMatch);
  const { me: you, rival } = sides(match, me);
  const finished = match.status === 'finished';

  const emotes = useEmotes();
  const send = async (id: string) => {
    setEmoteError('');
    try {
      showEmote(await sendEmote(client, match.id, id));
    } catch (e) {
      setEmoteError(e instanceof PvpError ? e.message : 'Could not send it.');
      window.setTimeout(() => setEmoteError(''), 2000);
    }
  };

  const forfeit = async () => {
    setConfirmQuit(false);
    try {
      setMatch(await matchForfeit(client, match.id));
    } catch {
      /* the sync loop will catch up */
    }
  };

  const rivalIdle = !finished && rival.gaps !== null && !rival.done && now - Date.parse(rival.last) > 60_000;
  const leftS = Math.max(0, Math.round((Date.parse(match.deadline) - now) / 1000));
  const emotesOpen = !finished || (match.finished_at !== null && now - Date.parse(match.finished_at) < 110_000);

  const panel = (
    <section className="pvp-panel" aria-label="Match">
      <div className="pvp-vs">
        <PlayerCard side={you} label="You" leading={you.score > rival.score} />
        <span className="pvp-vs__x" aria-hidden="true">
          VS
        </span>
        <PlayerCard side={rival} label={rival.name} profile leading={rival.score > you.score} rival idle={rivalIdle} />
      </div>
      <div className="pvp-bubbles" aria-live="polite">
        {bubbles.map((b) => {
          const e = emoteInfo(b.emote);
          return (
            <span key={b.key} className={`pvp-bubble${b.mine ? ' is-mine' : ''}`}>
              {e.image ? <img src={e.image} alt="" /> : e.emoji} {b.mine ? 'You' : rival.name}: {e.label}
            </span>
          );
        })}
      </div>
      <div className="pvp-actions">
        {emotesOpen && (
          <div className="pvp-emotes" role="group" aria-label="Send a sticker">
            {emotes.map((e) => (
              <button key={e.id} type="button" className="pvp-emote" title={e.label} aria-label={e.label} onClick={() => void send(e.id)}>
                {e.image ? <img src={e.image} alt="" /> : e.emoji}
              </button>
            ))}
          </div>
        )}
        {emoteError && <span className="feedback feedback--bad small">{emoteError}</span>}
        <StickerBar client={client} matchId={match.id} me={me} disabled={!emotesOpen} send={(s) => sendSticker(client, match.id, s)} />
        {!finished && (
          <span className="pvp-actions__right">
            <span className="muted small">⏱ {Math.floor(leftS / 60)}:{String(leftS % 60).padStart(2, '0')} left</span>
            {confirmQuit ? (
              <>
                <button type="button" className="btn btn--small btn--bad" onClick={() => void forfeit()}>
                  Yes, give up
                </button>
                <button type="button" className="btn btn--small btn--ghost" onClick={() => setConfirmQuit(false)}>
                  Keep playing
                </button>
              </>
            ) : (
              <button type="button" className="btn btn--small btn--ghost" onClick={() => setConfirmQuit(true)}>
                🏳️ Give up
              </button>
            )}
          </span>
        )}
      </div>
      {!finished && you.done && (
        <p className="callout" role="status">
          ✅ You finished! Waiting for {rival.name}… (the match ends when they finish, or 2½ minutes after their last answer).
        </p>
      )}
      {finished && hideResult && (
        <p className="callout">
          Match over.{' '}
          <button type="button" className="link-btn" onClick={() => setHideResult(false)}>
            See the result
          </button>
        </p>
      )}
    </section>
  );

  const duel = { level: match.level, seed: match.seed, run, panel };
  const song = match.mode === 'song' ? findSong(match.item) : undefined;
  const scene = match.mode === 'scene' ? findScene(match.item) : undefined;

  return (
    <div className="pvp-match">
      {song && <SongPlayer song={song} duel={duel} />}
      {scene && <ScenePlayer scene={scene} duel={duel} />}
      {!song && !scene && (
        <div className="sg">
          {panel}
          <p className="callout">
            This match uses a {match.mode} your app doesn’t have yet. Reload the page to update the app. <Es text="Recarga la página para actualizar la app." />
          </p>
        </div>
      )}
      {finished && !hideResult && <ResultCard match={match} me={me} onHide={() => setHideResult(true)} onExit={onExit} />}
    </div>
  );
}

function PlayerCard({ side, label, profile, leading, rival, idle }: { side: ReturnType<typeof sides>['me']; label: string; profile?: boolean; leading: boolean; rival?: boolean; idle?: boolean }) {
  const pct = side.gaps ? Math.round((side.answered / side.gaps) * 100) : 0;
  const status = side.done ? '🏁 Finished' : side.gaps === null ? (rival ? '⏳ Getting ready…' : 'Press “Start the battle”') : idle ? '💤 Not answering…' : `✍️ ${side.answered}/${side.gaps}`;
  return (
    <div className={`pvp-player${leading ? ' is-leading' : ''}${rival ? ' is-rival' : ''}`}>
      <p className="pvp-player__name">
        {profile ? <PlayerLink name={label} newTab /> : label} <span className="muted small">{rankFor(side.rating).tier.emoji} {side.rating}</span>
      </p>
      <p className="pvp-player__score">
        ⭐ {side.score}
        {side.streak >= 3 && <span className="pvp-streak"> 🔥{side.streak}</span>}
      </p>
      <div className="progress-bar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="muted small">
        {status} · ✅ {side.correct}
      </p>
    </div>
  );
}

function ResultCard({ match, me, onHide, onExit }: { match: PvpMatch; me: string; onHide: () => void; onExit: () => void }) {
  const { me: you, rival } = sides(match, me);
  const res = match.winner === null ? 'draw' : match.winner === me ? 'win' : 'loss';
  const delta = you.delta ?? 0;
  const before = rankFor(you.rating);
  const after = rankFor(you.rating + delta);
  const why =
    res === 'draw'
      ? 'Same score! Empate: nobody gains or loses rating points (+0 for both).'
      : match.finish_reason === 'forfeit'
      ? res === 'win'
        ? `${rival.name} gave up.`
        : 'You gave up.'
      : match.finish_reason === 'abandon'
        ? res === 'win'
          ? `${rival.name} stopped playing.`
          : 'You stopped answering for too long.'
        : match.finish_reason === 'timeout'
          ? 'Time is up.'
          : res === 'win'
              ? 'Higher score wins. Great ear!'
              : `${rival.name} scored more this time. Practice the missed words and try again!`;
  const title = useMemo(() => (res === 'win' ? '🏆 Victory!' : res === 'draw' ? '🤝 Empate · Draw' : '💪 Defeat'), [res]);
  return (
    <div className="pvp-overlay" role="dialog" aria-modal="true" aria-labelledby="pvp-result-title">
      <div className={`card pvp-result is-${res}`}>
        <h2 id="pvp-result-title">{title}</h2>
        <p>{why}</p>
        <div className="stats">
          <div className="stat">
            <strong>{you.score}</strong>
            <span>you</span>
          </div>
          <div className="stat">
            <strong>{rival.score}</strong>
            <span>
              <PlayerLink name={rival.name} />
            </span>
          </div>
          <div className="stat">
            <strong className={delta >= 0 ? 'pvp-up' : 'pvp-down'}>{delta >= 0 ? `+${delta}` : delta}</strong>
            <span>rating → {you.rating + delta}</span>
          </div>
        </div>
        {after.tier.id !== before.tier.id && (
          <p className="feedback feedback--ok">{delta > 0 ? `⬆️ Promoted to ${after.label}!` : `⬇️ Down to ${after.label}. You’ll be back!`}</p>
        )}
        <p className="muted small">
          {match.mode === 'song' ? '🎵' : '🎬'} {itemTitle(match)} · level {match.level.toUpperCase()}
        </p>
        <div className="sg-row">
          <button type="button" className="btn" onClick={onExit}>
            ⚔️ Back to the arena
          </button>
          <button type="button" className="btn btn--ghost" onClick={onHide}>
            Review the {match.mode === 'song' ? 'lyrics' : 'dialogue'} / send GG
          </button>
        </div>
      </div>
    </div>
  );
}
