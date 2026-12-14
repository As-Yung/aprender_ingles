import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useOnlineClient } from '../arcade/api';
import { useProgress } from '../../core/progress/ProgressContext';
import { missedDays } from '../../core/progress/streak';
import { rewardActivity, rewardPull, spendStreakFreeze, type RewardEvent, type RewardProfile } from './api';
import { describeEvent } from './describe';
import { ACTIVITY_EVENT, REFRESH_EVENT, type ActivityDetail } from './events';
import { Sticker } from './Sticker';
import { ITEM_BY_ID } from './catalog';
import './rewards.css';

interface RewardsState {
  /** null while loading or in local mode. */
  profile: RewardProfile | null;
  online: boolean;
  setProfile: (p: RewardProfile) => void;
  refresh: () => void;
}

const Ctx = createContext<RewardsState | null>(null);

const POLL_MS = 30_000;
const TOAST_MS = 5_000;

/**
 * Listens for new rewards (the server grants them) and shows pop-ups.
 * Checks on every navigation, every 30 s while the tab is visible, and when asked.
 */
export function RewardsProvider({ children }: { children: ReactNode }) {
  const client = useOnlineClient();
  const location = useLocation();
  const [profile, setProfile] = useState<RewardProfile | null>(null);
  const [toasts, setToasts] = useState<RewardEvent[]>([]);
  const busy = useRef(false);

  const pull = useCallback(async () => {
    if (!client || busy.current) return;
    busy.current = true;
    try {
      const r = await rewardPull(client);
      setProfile(r.profile);
      if (r.events.length) setToasts((t) => [...t, ...r.events].slice(-6));
    } catch {
      /* offline: try again later */
    } finally {
      busy.current = false;
    }
  }, [client]);

  useEffect(() => {
    void pull();
  }, [pull, location.pathname]);

  useEffect(() => {
    if (!client) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pull();
    }, POLL_MS);
    const onRefresh = () => void pull();
    const onActivity = (ev: Event) => {
      const { kind, ref } = (ev as CustomEvent<ActivityDetail>).detail;
      const send = async (retry: boolean) => {
        try {
          const r = await rewardActivity(client, kind, ref);
          if (!r.granted && r.reason === 'too_fast' && retry) {
            window.setTimeout(() => void send(false), 6000);
            return;
          }
          if (r.granted) await pull();
        } catch {
          /* best-effort */
        }
      };
      void send(true);
    };
    window.addEventListener(REFRESH_EVENT, onRefresh);
    window.addEventListener(ACTIVITY_EVENT, onActivity);
    document.addEventListener('visibilitychange', onRefresh);
    return () => {
      window.clearInterval(t);
      window.removeEventListener(REFRESH_EVENT, onRefresh);
      window.removeEventListener(ACTIVITY_EVENT, onActivity);
      document.removeEventListener('visibilitychange', onRefresh);
    };
  }, [client, pull]);

  // Streak freezes: if the day streak broke by 1–2 days and there are enough freezes, use them.
  const { data, keepStreak } = useProgress();
  const missed = missedDays(data.streak).join(',');
  const freezes = profile?.freezes ?? 0;
  const freezing = useRef('');
  useEffect(() => {
    if (!client || !missed || freezing.current === missed) return;
    const days = missed.split(',');
    if (days.length > freezes) return;
    freezing.current = missed;
    void (async () => {
      try {
        for (const day of days) if (!(await spendStreakFreeze(client, day))) return;
        keepStreak();
        await pull();
      } catch {
        freezing.current = '';
      }
    })();
  }, [client, missed, freezes, keepStreak, pull]);

  // Toasts disappear one by one.
  useEffect(() => {
    if (!toasts.length) return;
    const t = window.setTimeout(() => setToasts((x) => x.slice(1)), TOAST_MS);
    return () => window.clearTimeout(t);
  }, [toasts]);

  const value = useMemo<RewardsState>(
    () => ({ profile, online: !!client, setProfile, refresh: () => void pull() }),
    [profile, client, pull],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="rw-toasts" aria-live="polite">
        {toasts.slice(0, 3).map((e) => {
          const v = describeEvent(e);
          const sticker = v.item && ITEM_BY_ID[v.item]?.kind === 'sticker' ? v.item : null;
          return (
            <div key={e.id} className={`rw-toast ${v.big ? 'rw-toast--big' : ''}`} role="status">
              {sticker ? <Sticker id={sticker} size={44} /> : <span className="rw-toast__icon">{v.icon}</span>}
              <span className="rw-toast__body">
                <strong>{v.text}</strong>
                {v.gains && <small>{v.gains}</small>}
              </span>
              <button type="button" className="rw-toast__close" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== e.id))}>
                ×
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useRewards(): RewardsState {
  return useContext(Ctx) ?? { profile: null, online: false, setProfile: () => undefined, refresh: () => undefined };
}

/** Header chip: level, coins and unopened chests. Opens the rewards page. */
export function RewardChip() {
  const { profile } = useRewards();
  if (!profile) return null;
  return (
    <Link to="/premios" className="rw-chip" title="Your rewards" aria-label={`Rewards: level ${profile.level}, ${profile.coins} coins`}>
      <span className="rw-chip__lv">⭐ {profile.level}</span>
      <span className="rw-chip__coins">🪙 {profile.coins}</span>
      {profile.chests > 0 && <span className="rw-chip__chest">🎁 {profile.chests}</span>}
    </Link>
  );
}
