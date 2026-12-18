import { useEffect, useRef, useState } from 'react';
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
  /** Short English hint shown in the dropdown. */
  hint: string;
  badge?: number;
}

interface NavGroup {
  id: string;
  icon: string;
  label: string;
  items: NavItem[];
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
  const topnavRef = useRef<HTMLElement>(null);
  const tabbarRef = useRef<HTMLElement>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const bugs = Object.values(data.misses).filter((r) => !isMastered(r)).length;
  const dueWords = Object.values(data.srs).filter((c) => isDue(c)).length;

  // Close the account menu and scroll to the top on every navigation.
  useEffect(() => {
    menuRef.current?.removeAttribute('open');
    setOpenGroup(null);
    window.scrollTo?.({ top: 0 });
  }, [location.pathname]);

  // Close an open nav group on outside click or Escape.
  useEffect(() => {
    if (!openGroup) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!topnavRef.current?.contains(t) && !tabbarRef.current?.contains(t)) setOpenGroup(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenGroup(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openGroup]);

  const groups: NavGroup[] = [
    {
      id: 'learn',
      icon: '📚',
      label: 'Learn',
      items: [
        { to: '/hablar', icon: '🎙️', label: 'Talk', hint: 'Voice chat with an AI partner' },
        { to: '/pronunciacion', icon: '🗣️', label: 'Pronunciation', hint: 'See which words you said wrong' },
        { to: '/escribir', icon: '✍️', label: 'Writing', hint: 'Write and get corrections in Spanish' },
        { to: '/palabras', icon: '🧠', label: 'Words', hint: 'Learn and review vocabulary', badge: dueWords },
        { to: '/repaso', icon: '🐛', label: 'Bug Hunt', hint: 'Fix your past mistakes', badge: bugs },
        { to: '/dictados', icon: '✍️', label: 'Dictation', hint: 'Listen and type what you hear' },
        { to: '/audiolibros', icon: '🎧', label: 'Audiobooks', hint: 'Listen and read, English + Spanish' },
        { to: '/voz', icon: '🔊', label: 'Voice', hint: 'Listen and speak', },
        { to: '/examenes', icon: '📝', label: 'Exams', hint: 'Pass each lesson' },
        { to: '/prueba-nivel', icon: '🎯', label: 'Level test', hint: 'Find your English level (A1–C2)' },
        { to: '/ia', icon: '🤖', label: 'AI tutor', hint: 'Ask questions in English' },
      ],
    },
    {
      id: 'play',
      icon: '🎮',
      label: 'Play',
      items: [
        { to: '/arcade', icon: '🕹️', label: 'Games', hint: 'Quick word games' },
        { to: '/canciones', icon: '🎵', label: 'Songs', hint: 'Sing & Learn' },
        { to: '/escenas', icon: '🎬', label: 'Scenes', hint: 'TV and movie clips' },
      ],
    },
    {
      id: 'compete',
      icon: '🏆',
      label: 'Compete',
      items: [
        { to: '/pvp', icon: '⚔️', label: 'PvP', hint: 'Ranked matches' },
        { to: '/duelo', icon: '🤺', label: 'Duel', hint: 'Challenge a friend' },
        { to: '/premios', icon: '🎁', label: 'Rewards', hint: 'Chests, stickers and quests' },
      ],
    },
  ];
  const streak = currentStreak(data.streak);
  const doneToday = practisedToday(data.streak);
  const isAdmin = session?.user.role === 'admin';
  const username = session?.user.username ?? '';
  const inGroup = (g: NavGroup) => g.items.some((it) => location.pathname === it.to || location.pathname.startsWith(`${it.to}/`));
  const groupBadge = (g: NavGroup) => g.items.reduce((n, it) => n + (it.badge ?? 0), 0);

  const badge = (n: number) =>
    n > 0 ? (
      <span className="nav-badge" aria-label={`${n} to review`}>
        {n}
      </span>
    ) : null;

  /** One dropdown group. `place` decides the look: top bar (desktop) or bottom tab bar (phones). */
  const renderGroup = (g: NavGroup, place: 'topnav' | 'tabbar') => {
    const open = openGroup === `${place}:${g.id}`;
    const cls = `${place}__link`;
    return (
      <div key={g.id} className={`navgroup navgroup--${place}${open ? ' navgroup--open' : ''}`}>
        <button
          type="button"
          className={`${cls} navgroup__trigger${inGroup(g) ? ' active' : ''}`}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpenGroup(open ? null : `${place}:${g.id}`)}
        >
          <span className={`${cls}-icon`} aria-hidden="true">
            {g.icon}
          </span>
          <span className={`${cls}-label`}>{g.label}</span>
          {badge(groupBadge(g))}
          {place === 'topnav' && (
            <span className="navgroup__caret" aria-hidden="true">
              ▾
            </span>
          )}
        </button>
        {open && (
          <div className="navgroup__panel" role="menu" aria-label={g.label}>
            {g.items.map((it) => (
              <NavLink key={it.to} to={it.to} className="navgroup__item" role="menuitem">
                <span className="navgroup__item-icon" aria-hidden="true">
                  {it.icon}
                </span>
                <span className="navgroup__item-text">
                  <span className="navgroup__item-label">{it.label}</span>
                  <span className="navgroup__item-hint">{it.hint}</span>
                </span>
                {badge(it.badge ?? 0)}
              </NavLink>
            ))}
          </div>
        )}
      </div>
    );
  };

  const homeLink = (place: 'topnav' | 'tabbar') => (
    <NavLink to="/" end className={`${place}__link`} title="Home">
      <span className={`${place}__link-icon`} aria-hidden="true">
        🏠
      </span>
      <span className={`${place}__link-label`}>Home</span>
    </NavLink>
  );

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
        <nav className="topnav" aria-label="Main" ref={topnavRef}>
          {homeLink('topnav')}
          {groups.map((g) => renderGroup(g, 'topnav'))}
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
              <ThemeToggle className="menu__item" withLabel />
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
      <nav className="tabbar" aria-label="Main (mobile)" ref={tabbarRef}>
        {homeLink('tabbar')}
        {groups.map((g) => renderGroup(g, 'tabbar'))}
      </nav>
    </div>
  );
}
