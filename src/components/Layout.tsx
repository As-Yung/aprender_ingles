import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { config } from '../config/env';
import { useAuth } from '../core/auth/AuthContext';
import { SPANISH_HELP_LABEL, setSpanishHelp, useSpanishHelp, type SpanishHelp } from '../core/i18n/spanishHelp';
import { isMastered } from '../core/progress/misses';
import { isDue } from '../core/srs/leitner';
import { currentStreak, practisedToday } from '../core/progress/streak';
import { useProgress } from '../core/progress/ProgressContext';
import { AskAiPanel } from '../modules/ai-tutor/AskAiPanel';
import { FramedAvatar } from '../modules/rewards/Avatar';
import { RewardChip, RewardsProvider, useRewards } from '../modules/rewards/RewardsContext';
import '../styles/game-banner.css';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  to: string;
  icon: string;
  label: string;
  end?: boolean;
  badge?: number;
  /** Shown in the mobile bottom tab bar (max 5). The rest live in the account menu on phones. */
  tab?: boolean;
}

export function Layout() {
  return (
    <RewardsProvider>
      <LayoutInner />
    </RewardsProvider>
  );
}

function LayoutInner() {
  const { profile } = useRewards();
  const { service, session } = useAuth();
  const { data } = useProgress();
  const navigate = useNavigate();
  const location = useLocation();
  const spanish = useSpanishHelp();
  const menuRef = useRef<HTMLDetailsElement>(null);
  const bugs = Object.values(data.misses).filter((r) => !isMastered(r)).length;
  const dueWords = Object.values(data.srs).filter((c) => isDue(c)).length;

  // Close the account menu and scroll to the top on every navigation.
  useEffect(() => {
    menuRef.current?.removeAttribute('open');
    window.scrollTo?.({ top: 0 });
  }, [location.pathname]);

  const items: NavItem[] = [
    { to: '/', icon: '🏠', label: 'Home', end: true, tab: true },
    { to: '/arcade', icon: '🕹️', label: 'Games', tab: true },
    { to: '/canciones', icon: '🎵', label: 'Songs', tab: true },
    { to: '/escenas', icon: '🎬', label: 'Scenes', tab: true },
    { to: '/examenes', icon: '📝', label: 'Exams' },
    { to: '/pvp', icon: '⚔️', label: 'PvP' },
    { to: '/duelo', icon: '🤺', label: 'Duel' },
    { to: '/repaso', icon: '🐛', label: 'Bug Hunt', badge: bugs, tab: true },
    { to: '/palabras', icon: '🧠', label: 'Words', badge: dueWords },
    { to: '/voz', icon: '🔊', label: 'Voice' },
  ];
  const streak = currentStreak(data.streak);
  const doneToday = practisedToday(data.streak);
  const isAdmin = session?.user.role === 'admin';
  const username = session?.user.username ?? '';

  const navLinks = (cls: string, onlyTabs = false) =>
    items
      .filter((it) => !onlyTabs || it.tab)
      .map((it) => (
        <NavLink key={it.to} to={it.to} end={it.end} className={cls} title={it.label}>
          <span className={`${cls}-icon`} aria-hidden="true">
            {it.icon}
          </span>
          <span className={`${cls}-label`}>{it.label}</span>
          {!!it.badge && (
            <span className="nav-badge" aria-label={`${it.badge} to review`}>
              {it.badge}
            </span>
          )}
        </NavLink>
      ));

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <NavLink to="/" className="brand" aria-label="Tech Talk English, home">
          <span className="brand__logo" aria-hidden="true">
            EN
          </span>
          <span className="brand__name">
            Tech Talk <span className="brand__accent">English</span>
          </span>
        </NavLink>
        <nav className="topnav" aria-label="Main">
          {navLinks('topnav__link')}
          {isAdmin && (
            <NavLink to="/admin" className="topnav__link">
              <span className="topnav__link-icon" aria-hidden="true">
                🛡️
              </span>
              <span className="topnav__link-label">Admin</span>
            </NavLink>
          )}
        </nav>
        <div className="topbar__user">
          <RewardChip />
          {streak > 0 && (
            <span
              className={`streak-chip${doneToday ? '' : ' streak-chip--pending'}`}
              title={
                doneToday ? `${streak}-day streak. Done for today!` : `${streak}-day streak. Practise today to keep it!`
              }
            >
              🔥 {streak}
            </span>
          )}
          <ThemeToggle />
          <details className="menu" ref={menuRef}>
            <summary className="menu__trigger" aria-label="Account menu">
              <FramedAvatar name={username} frame={profile?.frame} />
              <span className="menu__name">{username}</span>
              <span aria-hidden="true" className="menu__caret">
                ▾
              </span>
            </summary>
            <div className="menu__panel" role="menu">
              <p className="menu__heading">
                Signed in as <strong>{username}</strong>
              </p>
              <label className="menu__field">
                <span>🇪🇸 Spanish help</span>
                <select
                  className="input input--small"
                  value={spanish}
                  onChange={(e) => setSpanishHelp(e.target.value as SpanishHelp)}
                >
                  {(Object.keys(SPANISH_HELP_LABEL) as SpanishHelp[]).map((k) => (
                    <option key={k} value={k}>
                      {SPANISH_HELP_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>
              {isAdmin && (
                <button className="menu__item" type="button" role="menuitem" onClick={() => navigate('/admin')}>
                  🛡️ Admin
                </button>
              )}
              <button className="menu__item" type="button" role="menuitem" onClick={() => navigate(`/perfil/${encodeURIComponent(username)}`)}>
                👤 My profile
              </button>
              <button className="menu__item" type="button" role="menuitem" onClick={() => navigate('/premios')}>
                🎁 Rewards
              </button>
              {items
                .filter((it) => !it.tab)
                .map((it) => (
                  <button
                    key={it.to}
                    className="menu__item menu__item--mobile"
                    type="button"
                    role="menuitem"
                    onClick={() => navigate(it.to)}
                  >
                    {it.icon} {it.label}
                  </button>
                ))}
              <button className="menu__item" type="button" role="menuitem" onClick={() => navigate('/ia')}>
                🤖 AI tutor
              </button>
              <button
                className="menu__item"
                type="button"
                role="menuitem"
                onClick={() => navigate('/cambiar-contrasena')}
              >
                🔑 Change password
              </button>
              <button
                className="menu__item menu__item--danger"
                type="button"
                role="menuitem"
                onClick={() => {
                  void service?.signOut().then(() => navigate('/login'));
                }}
              >
                ↩️ Sign out
              </button>
            </div>
          </details>
        </div>
      </header>
      {config.authMode === 'local' && (
        <div className="dev-banner">🧪 Local development mode: users are stored in this browser only.</div>
      )}
      <main className="content" id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="footer muted">
        Tech Talk English · Casual, spoken English for systems, IoT, security, AI, data and servers · Levels A1–C2
      </footer>
      <AskAiPanel />
      <nav className="tabbar" aria-label="Main (mobile)">
        {navLinks('tabbar__link', true)}
      </nav>
    </div>
  );
}
