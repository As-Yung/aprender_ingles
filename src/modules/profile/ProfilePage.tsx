import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { useAuth } from '../../core/auth/AuthContext';
import { useOnlineClient } from '../arcade/api';
import { isPlacement, rankFor } from '../pvp/tiers';
import { myItems } from '../rewards/api';
import { FramedAvatar, titleName } from '../rewards/Avatar';
import { ACHIEVEMENTS, ITEM_BY_ID, levelXp, TIER_REWARDS } from '../rewards/catalog';
import { Sticker } from '../rewards/Sticker';
import '../rewards/rewards.css';
import { findScene } from '../scenes/catalog';
import { findSong } from '../songs/catalog';
import {
  BANNERS,
  genreInfo,
  getMySettings,
  getProfile,
  GOALS,
  MAX_GENRES,
  MAX_SHOWCASE,
  PROFILE_GENRES,
  ProfileError,
  saveMySettings,
  type MyProfileSettings,
  type PublicProfile,
} from './api';
import { BIO_MAX, BIO_PROBLEM_TEXT, bioProblem, cleanBio } from './moderation';
import { PlayerLink } from './PlayerLink';
import './profile.css';

/** /perfil → my own profile. */
export function MyProfileRedirect() {
  const { session } = useAuth();
  const name = session?.user.username;
  return name ? <Navigate to={`/perfil/${encodeURIComponent(name)}`} replace /> : <Navigate to="/" replace />;
}

export default function ProfilePage() {
  const { username = '' } = useParams();
  const client = useOnlineClient();
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    if (!client) return;
    try {
      setProfile(await getProfile(client, username));
      setError('');
    } catch (e) {
      setError(e instanceof ProfileError ? e.message : 'Could not load this profile.');
    }
  }, [client, username]);

  useEffect(() => {
    setProfile(undefined);
    setEditing(false);
    void load();
  }, [load]);

  if (!client) {
    return (
      <div className="card">
        <h1>👤 Profile</h1>
        <p className="muted">Profiles are kept on the online server, so they are not available in local development mode.</p>
      </div>
    );
  }
  if (profile === undefined) {
    return <div className="card">{error ? <p className="error">{error}</p> : <p className="muted">Loading profile…</p>}</div>;
  }
  if (profile === null) {
    return (
      <div className="card pf-empty">
        <p className="pf-empty__icon" aria-hidden="true">
          🔍
        </p>
        <h1>Player not found</h1>
        <p className="muted">
          There’s no player called “{username}”. <Es text={`No hay ningún jugador llamado “${username}”.`} />
        </p>
        <Link className="btn btn--ghost" to="/">
          Back home
        </Link>
      </div>
    );
  }
  if (profile.private && !profile.is_me) {
    return (
      <div className="card pf-empty">
        <p className="pf-empty__icon" aria-hidden="true">
          🔒
        </p>
        <h1>{profile.username}</h1>
        <p className="muted">
          This profile is private. <Es text="Este perfil es privado." />
        </p>
      </div>
    );
  }

  if (editing && profile.is_me) {
    return (
      <ProfileEditor
        onDone={(saved) => {
          setEditing(false);
          if (saved) void load();
        }}
      />
    );
  }
  return <ProfileView p={profile} onEdit={() => setEditing(true)} />;
}

function ProfileView({ p, onEdit }: { p: PublicProfile; onEdit: () => void }) {
  const level = p.level ?? 1;
  const xp = p.xp ?? 0;
  const from = levelXp(level);
  const to = levelXp(level + 1);
  const pct = Math.min(100, Math.round(((xp - from) / Math.max(1, to - from)) * 100));
  const goal = GOALS.find((g) => g.id === p.goal);
  const recent = p.recent;
  const achievements = (p.achievements ?? [])
    .map((a) => ({ ...a, def: ACHIEVEMENTS.find((d) => d.id === a.id) }))
    .filter((a) => a.def);
  const showcase = (p.showcase ?? []).filter((s) => ITEM_BY_ID[s]?.kind === 'sticker');

  return (
    <div className="rw-page pf-page">
      <section className={`card pf-hero pf-banner--${p.banner ?? 'ocean'}`}>
        <div className="pf-hero__top">
          <FramedAvatar name={p.username} frame={p.frame} size={84} />
          <div className="pf-hero__who">
            <h1>
              {p.username}
              {p.is_me && p.private && (
                <span className="pf-lock" title="Only you can see your profile">
                  🔒 Private
                </span>
              )}
            </h1>
            {p.title && <p className="rw-title-tag">{titleName(p.title)}</p>}
            {goal && (
              <p className="pf-goal">
                {goal.icon} Learning English: {goal.label.toLowerCase()} <Es text={goal.es} />
              </p>
            )}
          </div>
          {p.is_me && (
            <button type="button" className="btn btn--ghost pf-edit" onClick={onEdit}>
              ✏️ Edit profile
            </button>
          )}
        </div>
        {p.bio ? <p className="pf-bio">{p.bio}</p> : p.is_me && <p className="pf-bio muted">Add a short bio so other players know you. ✍️</p>}
        <div className="rw-level pf-level">
          <strong>Level {level}</strong>
          <div className="rw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to next level">
            <span style={{ width: `${pct}%` }} />
          </div>
          <small className="muted">{xp.toLocaleString('en')} XP</small>
        </div>
      </section>

      <section className="pf-stats" aria-label="Highlights">
        <Stat icon="🔥" value={p.streak ?? 0} label="Day streak" />
        <Stat icon="⭐" value={level} label="Level" />
        <Stat icon="📘" value={p.lessons ?? 0} label="Lessons done" />
        <Stat icon="😀" value={p.stickers ?? 0} label="Stickers" />
        <Stat icon="🏅" value={achievements.length} label="Badges" />
      </section>

      <section className="card">
        <h2 className="section-title">⚔️ Ranked battles</h2>
        <p className="muted small">Season {p.season}</p>
        <div className="pf-ranked">
          {(['song', 'scene'] as const).map((mode) => {
            const r = p.pvp?.find((x) => x.mode === mode);
            const label = mode === 'song' ? '🎵 Songs' : '🎬 Scenes';
            if (!r) {
              return (
                <div key={mode} className="pf-rank">
                  <strong>{label}</strong>
                  <span className="muted">No ranked games yet</span>
                </div>
              );
            }
            const rank = rankFor(r.rating);
            return (
              <div key={mode} className="pf-rank">
                <strong>{label}</strong>
                <span className="pf-rank__tier">{isPlacement(r.games) ? '🎯 Placement' : rank.label}</span>
                <span className="muted small">
                  {r.rating} rating · best {r.peak} · {r.wins}W / {r.losses}L / {r.draws}D
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {(!!p.genres?.length || !!p.top_genres?.length) && (
        <section className="card">
          <h2 className="section-title">🎧 Favourite genres</h2>
          <div className="pf-chips">
            {(p.genres?.length ? p.genres : p.top_genres ?? []).map((g) => {
              const info = genreInfo(g);
              return info ? (
                <span key={g} className="chip chip--static">
                  {info.emoji} {info.label}
                </span>
              ) : null;
            })}
          </div>
          {!!p.genres?.length && !!p.top_genres?.length && (
            <p className="muted small">
              Most played: {p.top_genres.map((g) => genreInfo(g)?.label ?? g).join(', ')}
            </p>
          )}
        </section>
      )}

      {showcase.length > 0 && (
        <section className="card">
          <h2 className="section-title">✨ Sticker showcase</h2>
          <div className="pf-showcase">
            {showcase.map((s) => (
              <figure key={s}>
                <Sticker id={s} size={76} />
                <figcaption className="muted small">{ITEM_BY_ID[s]?.name}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="section-title">🏅 Badges</h2>
        {achievements.length === 0 ? (
          <p className="muted">No badges yet.</p>
        ) : (
          <ul className="pf-badges">
            {achievements.map((a) => (
              <li key={a.id} title={a.def!.goal.replace('{n}', String(a.def!.tiers[a.tier - 1]))}>
                <span className="pf-badges__icon" aria-hidden="true">
                  {a.def!.icon}
                </span>
                <strong>{a.def!.name}</strong>
                <small>
                  {TIER_REWARDS[a.tier - 1]?.icon} {TIER_REWARDS[a.tier - 1]?.name}
                </small>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent && (
        <section className="card">
          <h2 className="section-title">📈 Last 30 days</h2>
          <div className="pf-stats pf-stats--inline">
            <Stat icon="🎵" value={recent.songs} label="Songs" />
            <Stat icon="🎬" value={recent.scenes} label="Scenes" />
            <Stat icon="🕹️" value={recent.arcade} label="Arcade games" />
            <Stat icon="🏆" value={recent.duel_wins} label="Duels won" />
            <Stat icon="⚡" value={recent.xp_week} label="XP this week" />
            {recent.accuracy !== null && <Stat icon="🎯" value={`${recent.accuracy}%`} label="Accuracy" />}
          </div>
        </section>
      )}

      {!!p.matches?.length && (
        <section className="card">
          <h2 className="section-title">🥊 Recent battles</h2>
          <ul className="pf-matches">
            {p.matches.map((m, i) => {
              const item = m.mode === 'song' ? findSong(m.item)?.title : findScene(m.item)?.show;
              return (
                <li key={`${m.at}-${i}`} className={`pf-match pf-match--${m.result}`}>
                  <span className="pf-match__res">{m.result === 'win' ? '🏆 Win' : m.result === 'loss' ? '💥 Loss' : '🤝 Draw'}</span>
                  <span>
                    vs <PlayerLink name={m.opponent} />
                    <small className="muted">
                      {' '}
                      · {m.mode === 'song' ? '🎵' : '🎬'} {item ?? m.item}
                    </small>
                  </span>
                  {m.delta !== null && <span className="pf-match__delta">{m.delta > 0 ? `+${m.delta}` : m.delta}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: string; value: number | string; label: string }) {
  return (
    <div className="rw-stat pf-stat">
      <strong>
        <span aria-hidden="true">{icon}</span> {typeof value === 'number' ? value.toLocaleString('en') : value}
      </strong>
      <small>{label}</small>
    </div>
  );
}

function ProfileEditor({ onDone }: { onDone: (saved: boolean) => void }) {
  const client = useOnlineClient();
  const [s, setS] = useState<MyProfileSettings | null>(null);
  const [owned, setOwned] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!client) return;
    Promise.all([getMySettings(client), myItems(client).catch(() => [] as string[])])
      .then(([settings, items]) => {
        setS(settings);
        setOwned(items.filter((i) => ITEM_BY_ID[i]?.kind === 'sticker'));
      })
      .catch((e) => setError(e instanceof ProfileError ? e.message : 'Could not load your profile.'));
  }, [client]);

  const problem = useMemo(() => (s ? bioProblem(s.bio) : null), [s]);

  if (!s) return <div className="card">{error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>}</div>;

  const set = (patch: Partial<MyProfileSettings>) => setS({ ...s, ...patch });
  const toggle = (list: string[], id: string, max: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : list.length < max ? [...list, id] : list;
  const bioLen = [...cleanBio(s.bio)].length;

  async function save() {
    if (!client || !s || problem) return;
    setBusy(true);
    setError('');
    try {
      await saveMySettings(client, { ...s, bio: cleanBio(s.bio) });
      onDone(true);
    } catch (e) {
      setError(e instanceof ProfileError ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rw-page pf-page">
      <section className={`card pf-hero pf-banner--${s.banner}`}>
        <h1>✏️ Edit your profile</h1>
        <p className="muted">
          Other players can see it from the leaderboards and ranked battles. <Es text="Otros jugadores lo ven desde las clasificaciones y las batallas." />
        </p>
      </section>

      <section className="card pf-form">
        <label className="pf-field">
          <span className="pf-field__label">About me</span>
          <textarea
            className="input"
            rows={3}
            maxLength={BIO_MAX + 40}
            value={s.bio}
            placeholder="Hi! I’m learning English for my job in IoT. I love rock songs 🎸"
            onChange={(e) => set({ bio: e.target.value })}
            aria-describedby="pf-bio-help"
          />
          <small id="pf-bio-help" className={problem ? 'error' : 'muted'}>
            {problem ? (
              <>
                {BIO_PROBLEM_TEXT[problem].en} <Es text={BIO_PROBLEM_TEXT[problem].es} />
              </>
            ) : (
              `${bioLen}/${BIO_MAX} · No links, emails or phone numbers.`
            )}
          </small>
        </label>

        <fieldset className="pf-field">
          <legend className="pf-field__label">Banner colour</legend>
          <div className="pf-swatches">
            {BANNERS.map((b) => (
              <button
                key={b}
                type="button"
                className={`pf-swatch pf-banner--${b} ${s.banner === b ? 'is-selected' : ''}`}
                aria-pressed={s.banner === b}
                aria-label={b}
                title={b}
                onClick={() => set({ banner: b })}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="pf-field">
          <legend className="pf-field__label">Why are you learning English?</legend>
          <div className="pf-chips">
            {GOALS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`chip ${s.goal === g.id ? 'is-selected' : ''}`}
                aria-pressed={s.goal === g.id}
                onClick={() => set({ goal: s.goal === g.id ? null : g.id })}
              >
                {g.icon} {g.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="pf-field">
          <legend className="pf-field__label">
            Favourite genres <small className="muted">(up to {MAX_GENRES})</small>
          </legend>
          <div className="pf-chips">
            {PROFILE_GENRES.map((g) => {
              const on = s.genres.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  className={`chip ${on ? 'is-selected' : ''}`}
                  aria-pressed={on}
                  disabled={!on && s.genres.length >= MAX_GENRES}
                  onClick={() => set({ genres: toggle(s.genres, g.id, MAX_GENRES) })}
                >
                  {g.emoji} {g.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="pf-field">
          <legend className="pf-field__label">
            Sticker showcase <small className="muted">(up to {MAX_SHOWCASE})</small>
          </legend>
          {owned.length === 0 ? (
            <p className="muted">Win stickers in chests and achievements to show them here.</p>
          ) : (
            <div className="pf-showcase pf-showcase--pick">
              {owned.map((id) => {
                const on = s.showcase.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`pf-pick ${on ? 'is-selected' : ''}`}
                    aria-pressed={on}
                    title={ITEM_BY_ID[id]?.name}
                    disabled={!on && s.showcase.length >= MAX_SHOWCASE}
                    onClick={() => set({ showcase: toggle(s.showcase, id, MAX_SHOWCASE) })}
                  >
                    <Sticker id={id} size={56} />
                  </button>
                );
              })}
            </div>
          )}
        </fieldset>

        <p className="muted small">
          🖼️ Your avatar frame and title are in <Link to="/premios">Rewards → My style</Link>.
        </p>

        <label className="pf-toggle">
          <input type="checkbox" checked={s.private} onChange={(e) => set({ private: e.target.checked })} />
          <span>
            <strong>🔒 Private profile</strong>
            <small className="muted">
              {' '}
              Other players only see your name. <Es text="Los demás solo verán tu nombre." />
            </small>
          </span>
        </label>

        {error && <p className="error">{error}</p>}
        <div className="pf-actions">
          <button type="button" className="btn" disabled={busy || !!problem} onClick={() => void save()}>
            {busy ? 'Saving…' : '💾 Save'}
          </button>
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => onDone(false)}>
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}
