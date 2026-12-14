import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Es } from '../../components/Es';
import { useAuth } from '../../core/auth/AuthContext';
import { useOnlineClient } from '../arcade/api';
import {
  buyItem,
  equipItem,
  openChest,
  rewardState,
  RewardError,
  xpLeague,
  type ChestResult,
  type LeagueRow,
  type RewardState,
} from './api';
import { FramedAvatar, titleName } from './Avatar';
import {
  ACHIEVEMENTS,
  ITEM_BY_ID,
  ITEMS,
  QUEST_BY_ID,
  QUEST_REWARD,
  RARITY_LABEL,
  STICKERS,
  TIER_REWARDS,
  type RewardItem,
} from './catalog';
import { useRewards } from './RewardsContext';
import { Sticker } from './Sticker';
import './rewards.css';
import { PlayerLink } from '../profile/PlayerLink';

type Tab = 'today' | 'achievements' | 'collection' | 'shop' | 'style' | 'league';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: '📋' },
  { id: 'achievements', label: 'Achievements', icon: '🏅' },
  { id: 'collection', label: 'Stickers', icon: '😀' },
  { id: 'shop', label: 'Shop', icon: '🛒' },
  { id: 'style', label: 'My style', icon: '🖼️' },
  { id: 'league', label: 'XP league', icon: '🏆' },
];

export default function RewardsPage() {
  const client = useOnlineClient();
  const { session } = useAuth();
  const { setProfile } = useRewards();
  const [state, setState] = useState<RewardState | null>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [error, setError] = useState('');
  const [chest, setChest] = useState<ChestResult | 'opening' | null>(null);
  const username = session?.user.username ?? '';

  const load = useCallback(async () => {
    if (!client) return;
    try {
      const s = await rewardState(client);
      setState(s);
      setProfile(s.profile);
      setError('');
    } catch (e) {
      setError(e instanceof RewardError ? e.message : 'Could not load your rewards.');
    }
  }, [client, setProfile]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!client) {
    return (
      <div className="card">
        <h1>🎁 Rewards</h1>
        <p className="muted">Rewards are kept on the online server, so they are not available in local development mode.</p>
      </div>
    );
  }
  if (!state) {
    return <div className="card">{error ? <p className="error">{error}</p> : <p className="muted">Loading your rewards…</p>}</div>;
  }

  const p = state.profile;
  const owned = new Set(state.inventory);
  const pct = Math.min(100, Math.round(((p.xp - p.level_xp) / Math.max(1, p.next_xp - p.level_xp)) * 100));

  async function act<T>(fn: () => Promise<T>, after?: (r: T) => void) {
    try {
      const r = await fn();
      after?.(r);
      await load();
    } catch (e) {
      setError(e instanceof RewardError ? e.message : 'Something went wrong. Try again.');
    }
  }

  async function onOpenChest() {
    setChest('opening');
    setError('');
    try {
      const [r] = await Promise.all([openChest(client!), new Promise((res) => setTimeout(res, 1100))]);
      setChest(r as ChestResult);
      await load();
    } catch (e) {
      setChest(null);
      setError(e instanceof RewardError ? e.message : 'Could not open the chest.');
    }
  }

  return (
    <div className="rw-page">
      <section className="rw-hero card">
        <FramedAvatar name={username} frame={p.frame} size={64} />
        <div className="rw-hero__who">
          <h1>{username}</h1>
          {p.title && <p className="rw-title-tag">{titleName(p.title)}</p>}
          <div className="rw-level">
            <strong>Level {p.level}</strong>
            <div className="rw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to next level">
              <span style={{ width: `${pct}%` }} />
            </div>
            <small className="muted">
              {p.xp - p.level_xp} / {p.next_xp - p.level_xp} XP to level {p.level + 1}
            </small>
          </div>
        </div>
        <div className="rw-hero__stats">
          <span className="rw-stat" title="Coins">
            🪙 <strong>{p.coins}</strong>
            <small>coins</small>
          </span>
          <span className="rw-stat" title="Streak freezes">
            🧊 <strong>{p.freezes}</strong>
            <small>freezes</small>
          </span>
          <button type="button" className="rw-chest-btn" disabled={p.chests < 1 || chest === 'opening'} onClick={() => void onOpenChest()}>
            <span className={`rw-chest ${chest === 'opening' ? 'rw-chest--shake' : ''}`} aria-hidden="true">
              🎁
            </span>
            {p.chests > 0 ? `Open chest (${p.chests})` : 'No chests'}
          </button>
        </div>
      </section>

      {chest && chest !== 'opening' && <ChestReveal result={chest} onClose={() => setChest(null)} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <nav className="rw-tabs" aria-label="Rewards sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`rw-tab ${tab === t.id ? 'is-active' : ''}`} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            <span aria-hidden="true">{t.icon}</span> {t.label}
          </button>
        ))}
      </nav>

      {tab === 'today' && <Today state={state} />}
      {tab === 'achievements' && <Achievements state={state} />}
      {tab === 'collection' && <Collection owned={owned} />}
      {tab === 'shop' && (
        <Shop owned={owned} coins={p.coins} freezes={p.freezes} onBuy={(id) => void act(() => buyItem(client, id))} />
      )}
      {tab === 'style' && (
        <Style
          owned={owned}
          frame={p.frame}
          title={p.title}
          username={username}
          onEquip={(slot, id) => void act(() => equipItem(client, slot, id))}
        />
      )}
      {tab === 'league' && <League />}
    </div>
  );
}

function ChestReveal({ result, onClose }: { result: ChestResult; onClose: () => void }) {
  const item = result.item ? ITEM_BY_ID[result.item] : null;
  return (
    <div className={`rw-reveal card rw-reveal--${result.rarity}`} role="dialog" aria-label="Chest opened">
      <p className="eyebrow">{RARITY_LABEL[result.rarity]}</p>
      {item ? (
        <>
          {item.kind === 'sticker' ? <Sticker id={item.id} size={120} /> : <FramedAvatar name="★" frame={item.id} size={96} />}
          <h2>{item.name}</h2>
          <p className="muted">New {item.kind}! {item.kind === 'sticker' ? 'Send it to your rival in online duels.' : 'Equip it in “My style”.'}</p>
        </>
      ) : (
        <>
          <p className="rw-reveal__big">🪙</p>
          <h2>Duplicate turned into coins</h2>
          <p className="muted">You already had every {RARITY_LABEL[result.rarity].toLowerCase()} item, so you get +{result.bonus} bonus coins.</p>
        </>
      )}
      <p>
        <strong>+{result.coins + result.bonus} 🪙</strong>
      </p>
      <button className="btn" type="button" onClick={onClose}>
        Awesome!
      </button>
    </div>
  );
}

function Today({ state }: { state: RewardState }) {
  const done = state.quests.filter((q) => q.done).length;
  return (
    <section className="card">
      <h2 className="section-title">📋 Daily quests</h2>
      <p className="muted">
        New quests every day. Each one gives +{QUEST_REWARD.xp} XP and +{QUEST_REWARD.coins} 🪙. Finish all three for a 🎁 daily chest.{' '}
        <Es text="Misiones nuevas cada día. Completa las tres para ganar un cofre diario." />
      </p>
      <ul className="rw-quests">
        {state.quests.map((q) => {
          const def = QUEST_BY_ID[q.id];
          return (
            <li key={q.id} className={`rw-quest ${q.done ? 'is-done' : ''}`}>
              <span className="rw-quest__check" aria-hidden="true">
                {q.done ? '✅' : '⬜'}
              </span>
              <span className="rw-quest__text">
                <strong>{def?.text ?? q.id}</strong>
                {def && <Es text={def.es} />}
                <span className="rw-bar rw-bar--thin">
                  <span style={{ width: `${(q.progress / q.target) * 100}%` }} />
                </span>
                <small className="muted">
                  {q.progress} / {q.target}
                </small>
              </span>
              {!q.done && def && (
                <Link className="btn btn--small" to={def.to}>
                  Go
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className={`rw-daily ${state.daily_chest ? 'is-done' : ''}`}>
        🎁 Daily chest: {state.daily_chest ? 'earned today!' : `${done} / 3 quests`}
      </p>
      <h2 className="section-title">✨ How to earn</h2>
      <ul className="rw-earn">
        <li>📘 Lesson section: +15 XP · +5 🪙 (once per section)</li>
        <li>🐛 Bug Hunt round: +20 XP · +8 🪙</li>
        <li>🎵 Song / 🎬 scene: up to +60 XP · +25 🪙, perfect run +15 XP bonus</li>
        <li>🕹️ Arcade game: up to +50 XP · +20 🪙</li>
        <li>🤺 Online duel: win +50 XP · +25 🪙, lose +20 XP · +8 🪙</li>
        <li>⭐ Every new level: a 🎁 chest and coins. Levels 2, 5, 10, 20, 25 and 30 unlock titles and frames.</li>
      </ul>
    </section>
  );
}

function Achievements({ state }: { state: RewardState }) {
  return (
    <section className="rw-achievements">
      {ACHIEVEMENTS.map((a) => {
        const s = state.achievements.find((x) => x.id === a.id) ?? { tier: 0, count: 0 };
        const next = s.tier < 3 ? a.tiers[s.tier]! : null;
        const prev = s.tier > 0 ? a.tiers[s.tier - 1]! : 0;
        const pct = next ? Math.min(100, ((s.count - prev) / (next - prev)) * 100) : 100;
        return (
          <article key={a.id} className={`card rw-ach rw-ach--t${s.tier}`}>
            <div className="rw-ach__icon" aria-hidden="true">
              {a.icon}
            </div>
            <div className="rw-ach__body">
              <h3>
                {a.name} {s.tier > 0 && <span aria-label={TIER_REWARDS[s.tier - 1]!.name}>{TIER_REWARDS[s.tier - 1]!.icon}</span>}
              </h3>
              <p className="muted">{next ? a.goal.replace('{n}', String(next)) : 'All tiers complete!'}</p>
              <Es text={a.es.replace('{n}', String(next ?? a.tiers[2]))} />
              <span className="rw-bar rw-bar--thin">
                <span style={{ width: `${pct}%` }} />
              </span>
              <small className="muted">
                {s.count} / {next ?? a.tiers[2]} · next: {next ? rewardText(s.tier, a) : '—'}
              </small>
            </div>
            <Sticker id={a.sticker} size={56} locked={s.tier < 3} />
          </article>
        );
      })}
    </section>
  );
}

function rewardText(tier: number, a: (typeof ACHIEVEMENTS)[number]): string {
  const r = TIER_REWARDS[tier]!;
  const extra = tier === 1 ? ` + title “${ITEM_BY_ID[a.title]?.name}”` : tier === 2 ? ` + sticker + 🎁` : '';
  return `+${r.xp} XP · +${r.coins} 🪙${extra}`;
}

function howToGet(it: RewardItem): string {
  if (it.unlockLevel) return `Reach level ${it.unlockLevel}`;
  const a = ACHIEVEMENTS.find((x) => x.sticker === it.id || x.title === it.id);
  if (a) return `${a.name} achievement (${a.sticker === it.id ? 'gold' : 'silver'})`;
  const ways = [it.inChest ? 'chests' : '', it.price ? `shop ${it.price} 🪙` : ''].filter(Boolean);
  return ways.join(' or ') || 'Special';
}

function Collection({ owned }: { owned: Set<string> }) {
  const have = STICKERS.filter((s) => owned.has(s.id)).length;
  return (
    <section className="card">
      <h2 className="section-title">
        😀 Sticker album · {have} / {STICKERS.length}
      </h2>
      <p className="muted">
        Send your stickers to your rival during online duels. Get more from chests, the shop and achievements.{' '}
        <Es text="Envía tus stickers al rival en los duelos en línea." />
      </p>
      <div className="rw-album">
        {STICKERS.map((s) => {
          const has = owned.has(s.id);
          return (
            <figure key={s.id} className={`rw-album__slot rw-rarity--${s.rarity}`}>
              <Sticker id={s.id} size={84} locked={!has} />
              <figcaption>
                <strong>{has ? s.name : '???'}</strong>
                <small>
                  {RARITY_LABEL[s.rarity]}
                  {!has && ` · ${howToGet(s)}`}
                </small>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

function Shop({ owned, coins, freezes, onBuy }: { owned: Set<string>; coins: number; freezes: number; onBuy: (id: string) => void }) {
  const forSale = ITEMS.filter((i) => i.price);
  const groups: { title: string; items: RewardItem[] }[] = [
    { title: '🧊 Streak protection', items: forSale.filter((i) => i.kind === 'consumable') },
    { title: '😀 Stickers', items: forSale.filter((i) => i.kind === 'sticker') },
    { title: '🖼️ Avatar frames', items: forSale.filter((i) => i.kind === 'frame') },
    { title: '🏷️ Titles', items: forSale.filter((i) => i.kind === 'title') },
  ];
  return (
    <section className="card">
      <p className="muted">
        Coins are only earned by learning and playing. The shop sells looks, not advantages.{' '}
        <Es text="Las monedas solo se ganan aprendiendo. La tienda vende estilo, no ventajas." />
      </p>
      {groups.map((g) => (
        <div key={g.title}>
          <h2 className="section-title">{g.title}</h2>
          <div className="rw-shop">
            {g.items.map((it) => {
              const isFreeze = it.id === 'streak-freeze';
              const has = !isFreeze && owned.has(it.id);
              const full = isFreeze && freezes >= 2;
              return (
                <article key={it.id} className={`rw-shop__item rw-rarity--${it.rarity}`}>
                  <ItemPreview item={it} />
                  <strong>{it.name}</strong>
                  <Es text={it.es} />
                  {isFreeze && <small className="muted">Saves your day streak if you miss a day. You have {freezes} / 2.</small>}
                  <button
                    type="button"
                    className="btn btn--small"
                    disabled={has || full || coins < (it.price ?? 0)}
                    onClick={() => onBuy(it.id)}
                  >
                    {has ? 'Owned' : full ? 'Full' : `🪙 ${it.price}`}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function ItemPreview({ item }: { item: RewardItem }) {
  if (item.kind === 'sticker') return <Sticker id={item.id} size={72} />;
  if (item.kind === 'frame') return <FramedAvatar name="A" frame={item.id} size={56} />;
  if (item.kind === 'title') return <span className="rw-title-tag">{item.name}</span>;
  return (
    <span className="rw-big-icon" aria-hidden="true">
      🧊
    </span>
  );
}

function Style({
  owned,
  frame,
  title,
  username,
  onEquip,
}: {
  owned: Set<string>;
  frame: string | null;
  title: string | null;
  username: string;
  onEquip: (slot: 'frame' | 'title', id: string | null) => void;
}) {
  const frames = ITEMS.filter((i) => i.kind === 'frame');
  const titles = ITEMS.filter((i) => i.kind === 'title');
  return (
    <section className="card">
      <h2 className="section-title">🖼️ Avatar frame</h2>
      <div className="rw-shop">
        <button type="button" className={`rw-shop__item ${!frame ? 'is-equipped' : ''}`} onClick={() => onEquip('frame', null)}>
          <FramedAvatar name={username} size={56} />
          <strong>No frame</strong>
        </button>
        {frames.map((f) => {
          const has = owned.has(f.id);
          return (
            <button
              key={f.id}
              type="button"
              className={`rw-shop__item rw-rarity--${f.rarity} ${frame === f.id ? 'is-equipped' : ''} ${has ? '' : 'is-locked'}`}
              disabled={!has}
              onClick={() => onEquip('frame', f.id)}
            >
              <FramedAvatar name={username} frame={f.id} size={56} />
              <strong>{f.name}</strong>
              <small className="muted">{has ? (frame === f.id ? 'Equipped' : 'Equip') : `🔒 ${howToGet(f)}`}</small>
            </button>
          );
        })}
      </div>
      <h2 className="section-title">🏷️ Title</h2>
      <div className="rw-titles">
        <button type="button" className={`rw-title-tag ${!title ? 'is-equipped' : ''}`} onClick={() => onEquip('title', null)}>
          No title
        </button>
        {titles.map((t) => {
          const has = owned.has(t.id);
          return (
            <button
              key={t.id}
              type="button"
              className={`rw-title-tag rw-rarity--${t.rarity} ${title === t.id ? 'is-equipped' : ''} ${has ? '' : 'is-locked'}`}
              disabled={!has}
              title={has ? t.es : howToGet(t)}
              onClick={() => onEquip('title', t.id)}
            >
              {has ? t.name : `🔒 ${t.name}`}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function League() {
  const client = useOnlineClient();
  const [period, setPeriod] = useState<'week' | 'all'>('week');
  const [rows, setRows] = useState<LeagueRow[] | null>(null);
  useEffect(() => {
    if (!client) return;
    setRows(null);
    void xpLeague(client, period)
      .then(setRows)
      .catch(() => setRows([]));
  }, [client, period]);
  return (
    <section className="card">
      <div className="row rw-league__head">
        <h2 className="section-title">🏆 XP league</h2>
        <div className="rw-tabs rw-tabs--small">
          <button type="button" className={`rw-tab ${period === 'week' ? 'is-active' : ''}`} onClick={() => setPeriod('week')}>
            This week
          </button>
          <button type="button" className={`rw-tab ${period === 'all' ? 'is-active' : ''}`} onClick={() => setPeriod('all')}>
            All time
          </button>
        </div>
      </div>
      <p className="muted">
        The weekly league restarts every Monday. <Es text="La liga semanal se reinicia cada lunes." />
      </p>
      {!rows ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No XP yet this week. Be the first!</p>
      ) : (
        <ol className="rw-league">
          {rows.map((r) => (
            <li key={`${r.rank}-${r.username}`} className={r.is_me ? 'is-me' : ''}>
              <span className="rw-league__rank">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : `#${r.rank}`}</span>
              <FramedAvatar name={r.username} frame={r.frame} size={34} />
              <span className="rw-league__who">
                <strong>
                  <PlayerLink name={r.username} />
                  {r.is_me && ' (you)'}
                </strong>
                <small className="muted">
                  Level {r.level}
                  {r.title ? ` · ${titleName(r.title)}` : ''}
                </small>
              </span>
              <span className="rw-league__xp">{r.xp} XP</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
