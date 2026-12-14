import { useEffect, useState } from 'react';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { SongApiError, sceneLeaderboard, useOnlineClient, type SceneBoardRow } from './api';
import { SCENE_GENRES as GENRES, type SceneGenre as Genre } from './difficulty';
import { PlayerLink } from '../profile/PlayerLink';

const MEDALS = ['🥇', '🥈', '🥉'];

/** Leaderboard by genre and English level: sum of each player’s best score per scene. */
export function SceneLeaderboard({ level, onLevel, initialGenre = 'all', refreshKey = 0 }: { level: LevelId; onLevel?: (l: LevelId) => void; initialGenre?: Genre | 'all'; refreshKey?: number }) {
  const client = useOnlineClient();
  const [genre, setGenre] = useState<Genre | 'all'>(initialGenre);
  const [rows, setRows] = useState<SceneBoardRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!client) return;
    let off = false;
    setRows(null);
    setError('');
    sceneLeaderboard(client, genre, level)
      .then((r) => !off && setRows(r))
      .catch((e) => !off && setError(e instanceof SongApiError ? e.message : 'Could not load the leaderboard.'));
    return () => {
      off = true;
    };
  }, [client, genre, level, refreshKey]);

  if (!client) return <p className="callout">Leaderboards are available on the online version of the app.</p>;

  const g = GENRES.find((x) => x.id === genre);
  return (
    <section className="card sg-board" aria-label="Scene leaderboard">
      <h2 className="section-title">
        🏆 {g ? `${g.emoji} ${g.label}` : '🎬 All genres'} · {level.toUpperCase()}
      </h2>
      <p className="muted small">
        Your score = the sum of your best score on every scene of this genre at this level. Play more scenes (and harder ones) to climb. A play counts
        when you fill every gap and watch at least half of the scene.
      </p>
      <Es block text="Tu puntaje es la suma de tu mejor puntaje en cada escena de este género y nivel. Las escenas más difíciles dan más puntos." />
      <div className="sg-row">
        <select className="input input--small" value={genre} onChange={(e) => setGenre(e.target.value as Genre | 'all')} aria-label="Genre">
          <option value="all">🎬 All genres</option>
          {GENRES.map((x) => (
            <option key={x.id} value={x.id}>
              {x.emoji} {x.label}
            </option>
          ))}
        </select>
        {onLevel && (
          <select className="input input--small" value={level} onChange={(e) => onLevel(e.target.value as LevelId)} aria-label="Level">
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {error && <p className="feedback feedback--bad">{error}</p>}
      {!rows && !error && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && <p className="muted">Nobody has a score here yet. Be the first! 🎬</p>}
      {rows && rows.length > 0 && (
        <table className="sg-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Player</th>
              <th scope="col">Points</th>
              <th scope="col">Scenes</th>
              <th scope="col">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.rank}-${r.username}`} className={r.is_me ? 'me' : ''}>
                <td>{MEDALS[r.rank - 1] ?? r.rank}</td>
                <td>
                  <PlayerLink name={r.username} />
                  {r.is_me && ' (you)'}
                </td>
                <td>{r.score.toLocaleString('en')}</td>
                <td>{r.scenes}</td>
                <td>{r.accuracy}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
