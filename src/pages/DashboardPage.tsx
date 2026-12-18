import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LEVELS, loadAllLevels } from '../content';
import type { Level } from '../content/types';
import { useAuth } from '../core/auth/AuthContext';
import { useProgress } from '../core/progress/ProgressContext';
import { isMastered } from '../core/progress/misses';
import { currentStreak, practisedToday } from '../core/progress/streak';
import { isDue } from '../core/srs/leitner';
import { vocabStats } from '../core/vocab/stats';
import { BOSS_GAME, GAMES } from '../modules/arcade/engine';
import { AiTutorSetup } from '../modules/ai-tutor/AiTutorPage';
import { MODULES } from '../modules/registry';
import '../styles/game-banner.css';

/** Size of the curated song catalogue (kept here so Home doesn't load the songs module). */
const SONG_COUNT = 107;
const SCENE_COUNT = 215;

type Tab = 'overview' | 'lessons' | 'games' | 'review' | 'ai';
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'overview', icon: '✨', label: 'Overview' },
  { id: 'lessons', icon: '📚', label: 'Lessons' },
  { id: 'games', icon: '🎮', label: 'Games' },
  { id: 'review', icon: '🔁', label: 'Review' },
  { id: 'ai', icon: '🤖', label: 'AI tutor' },
];
const isTab = (t: string | null): t is Tab => TABS.some((x) => x.id === t);
/** A few games shown directly on Home; the full list lives in the Arcade. */
const FEATURED = ['meaning-match', 'spelling-bee', 'listen-pick', 'sentence-builder', 'hangman', 'speed-sprint'];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 19) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { session } = useAuth();
  const { data } = useProgress();
  const streak = currentStreak(data.streak);
  const [levels, setLevels] = useState<Level[]>([]);
  useEffect(() => {
    void loadAllLevels().then(setLevels);
  }, []);

  const pct = (lv: Level) => {
    const total = lv.topics.length * MODULES.length;
    const done = lv.topics.reduce(
      (acc, t) => acc + MODULES.filter((m) => data.topics[`${lv.id}/${t.id}`]?.[m.id]?.completed).length,
      0,
    );
    return total ? Math.round((done / total) * 100) : 0;
  };
  const dueWords = Object.values(data.srs).filter((c) => isDue(c)).length;
  const learnedWords = vocabStats(data.srs).learned;
  const bugs = Object.values(data.misses).filter((r) => !isMastered(r)).length;

  // "Continue where you left off": the most recently touched topic.
  const resume = useMemo(() => {
    let best: { key: string; at: number } | null = null;
    for (const [key, sections] of Object.entries(data.topics)) {
      for (const s of Object.values(sections)) {
        if (!best || s.updatedAt > best.at) best = { key, at: s.updatedAt };
      }
    }
    if (!best) return null;
    const [levelId, topicId] = best.key.split('/');
    const level = levels.find((l) => l.id === levelId);
    const topic = level?.topics.find((t) => t.id === topicId);
    if (!level || !topic) return null;
    const done = MODULES.filter((m) => data.topics[best.key]?.[m.id]?.completed).length;
    return { level, topic, done };
  }, [data.topics, levels]);

  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: Tab = isTab(tabParam) ? tabParam : 'overview';
  const selectTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true });
  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    selectTab(TABS[n]!.id);
    document.getElementById(`hometab-${TABS[n]!.id}`)?.focus();
  };

  const featured = useMemo(() => {
    const picked = FEATURED.map((id) => GAMES.find((g) => g.id === id)).filter((g): g is (typeof GAMES)[number] => !!g);
    return picked.length >= 4 ? picked : GAMES.slice(0, 6);
  }, []);
  const totalGames = GAMES.length + 1;
  const overall = levels.length ? Math.round(levels.reduce((a, l) => a + pct(l), 0) / levels.length) : 0;
  // Suggested next level: the first one that isn't finished yet, starting at the placement-test level.
  const placed = data.placement?.level;
  const unfinished = (m: (typeof LEVELS)[number]) => {
    const lv = levels.find((l) => l.id === m.id);
    return !lv || pct(lv) < 100;
  };
  const fromPlaced = placed ? LEVELS.slice(LEVELS.findIndex((m) => m.id === placed)) : LEVELS;
  const nextLevel = fromPlaced.find(unfinished) ?? LEVELS.find(unfinished);
  const placedMeta = placed ? LEVELS.find((m) => m.id === placed) : undefined;

  const levelGrid = (
    <div className="level-grid">
      {LEVELS.map((meta) => {
        const lv = levels.find((l) => l.id === meta.id);
        const p = lv ? pct(lv) : 0;
        return (
          <Link key={meta.id} to={`/nivel/${meta.id}`} className="level-card" style={{ ['--level' as string]: meta.color }}>
            <div className="level-card__top">
              <span className="level-card__badge">{meta.name}</span>
              {meta.id === placed && <span className="level-card__you">🎯 Your level</span>}
              <span className="level-card__pct">{p}%</span>
            </div>
            <h3>{meta.label}</h3>
            <p>{meta.description}</p>
            <div className="progress-bar" aria-label={`Progress ${p}%`}>
              <span style={{ width: `${p}%`, background: meta.color }} />
            </div>
            <small className="muted">{lv ? `${lv.topics.length} topics` : 'Loading…'}</small>
          </Link>
        );
      })}
    </div>
  );

  const resumeCard = resume && (
    <Link className="resume-card" to={`/nivel/${resume.level.id}/${resume.topic.id}`} style={{ ['--level' as string]: resume.level.color }}>
      <span className="resume-card__emoji" aria-hidden="true">
        {resume.topic.emoji}
      </span>
      <span className="resume-card__body">
        <small className="eyebrow">Continue where you left off · {resume.level.name}</small>
        <strong>{resume.topic.title}</strong>
        <span className="progress-bar">
          <span style={{ width: `${(resume.done / MODULES.length) * 100}%`, background: resume.level.color }} />
        </span>
      </span>
      <span className="resume-card__cta" aria-hidden="true">
        Resume ➜
      </span>
    </Link>
  );

  return (
    <div className="dashboard">
      <section className="hero hero--dashboard hero--compact">
        <div className="hero__text">
          <p className="eyebrow">Your English for tech</p>
          <h1>
            {greeting()}, {session?.user.username}! 👋
          </h1>
        </div>
        <div className="stats">
          <div className="stat">
            <strong>🔥 {streak}</strong>
            <span>{streak > 0 && !practisedToday(data.streak) ? 'practise today!' : 'day streak'}</span>
          </div>
          <Link to="/palabras" className="stat stat--link">
            <strong>🧠 {learnedWords}</strong>
            <span>words learned</span>
          </Link>
          <Link to="/palabras" className="stat stat--link">
            <strong>🔁 {dueWords}</strong>
            <span>due today</span>
          </Link>
          <button type="button" className="stat stat--link" onClick={() => selectTab('review')}>
            <strong>🐛 {bugs}</strong>
            <span>bugs to squash</span>
          </button>
        </div>
      </section>

      <div className="subtabs" role="tablist" aria-label="Home sections" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`hometab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`homepanel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className={`subtab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => selectTab(t.id)}
          >
            <span aria-hidden="true">{t.icon}</span> {t.label}
            {t.id === 'review' && bugs + dueWords > 0 && <span className="nav-badge">{bugs + dueWords}</span>}
          </button>
        ))}
      </div>

      <div className="subtab-panel" role="tabpanel" id={`homepanel-${tab}`} aria-labelledby={`hometab-${tab}`} key={tab}>
        {tab === 'overview' && (
          <>
            {!data.placement && !resume && (
              <Link to="/prueba-nivel" className="resume-card placement-banner">
                <span className="resume-card__emoji" aria-hidden="true">
                  🎯
                </span>
                <span className="resume-card__body">
                  <small className="eyebrow">New here? Don't start from zero</small>
                  <strong>Take the level test to find your level (A1–C2)</strong>
                </span>
                <span className="resume-card__cta" aria-hidden="true">
                  Start ➜
                </span>
              </Link>
            )}
            {resumeCard}
            <h2 className="section-title">🚀 Quick start</h2>
            <div className="quick-grid">
              {nextLevel && (
                <Link to={`/nivel/${nextLevel.id}`} className="action-card" style={{ ['--level' as string]: nextLevel.color }}>
                  <span className="action-card__icon" aria-hidden="true">
                    📚
                  </span>
                  <span>
                    <strong>{resume ? 'Next lesson' : 'Start learning'}</strong>
                    <small>
                      Level {nextLevel.name} · {nextLevel.label}. Notes, vocabulary, hands-on lab, dialogues and more.
                    </small>
                  </span>
                </Link>
              )}
              <Link to="/prueba-nivel" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎯
                </span>
                <span>
                  <strong>Level test</strong>
                  <small>
                    {placedMeta
                      ? `Your level: ${placedMeta.name} · ${placedMeta.label}. Take it again any time to check your progress.`
                      : 'A short test that finds your English level, from A1 to C2.'}
                  </small>
                </span>
              </Link>
              <Link to="/examenes" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  📝
                </span>
                <span>
                  <strong>Lesson exams</strong>
                  <small>Pass a song, a scene, the games and the vocabulary of each lesson, then the final test.</small>
                </span>
              </Link>
              <Link to="/palabras" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🧠
                </span>
                <span>
                  <strong>Learn new words</strong>
                  <small>
                    {dueWords > 0 ? `${dueWords} words to review, then a new batch.` : 'Daily batches of new words with spaced review.'}
                  </small>
                </span>
              </Link>
              <Link to="/hablar" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎙️
                </span>
                <span>
                  <strong>Talk</strong>
                  <small>A voice call with an AI partner: just speak, it answers with a natural voice and corrects you.</small>
                </span>
              </Link>
              <Link to="/pronunciacion" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🗣️
                </span>
                <span>
                  <strong>Pronunciation</strong>
                  <small>Read a sentence aloud and see which words you said wrong, with a score for each one.</small>
                </span>
              </Link>
              <Link to="/escribir" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  ✍️
                </span>
                <span>
                  <strong>Writing</strong>
                  <small>Write a short text and get it corrected, with explanations in Spanish.</small>
                </span>
              </Link>
              <Link to="/dictados" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎧
                </span>
                <span>
                  <strong>Dictation</strong>
                  <small>Listen and type what you hear, with word-by-word correction.</small>
                </span>
              </Link>
              <Link to="/audiolibros" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  📖
                </span>
                <span>
                  <strong>Audiobooks</strong>
                  <small>Listen and read books side by side in English and Spanish.</small>
                </span>
              </Link>
              <Link to="/voz" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🔊
                </span>
                <span>
                  <strong>Voice</strong>
                  <small>Choose the voice that reads words, phrases and dialogues, and its speed.</small>
                </span>
              </Link>
              <Link to="/repaso" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🐛
                </span>
                <span>
                  <strong>Bug Hunt</strong>
                  <small>{bugs > 0 ? `${bugs} past mistakes waiting to be fixed.` : 'Fix your past mistakes so they never come back.'}</small>
                </span>
              </Link>
              <Link to="/ia" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🤖
                </span>
                <span>
                  <strong>AI tutor</strong>
                  <small>Ask any question about English and get a clear answer.</small>
                </span>
              </Link>
              <button type="button" className="action-card" onClick={() => selectTab('games')}>
                <span className="action-card__icon" aria-hidden="true">
                  🎮
                </span>
                <span>
                  <strong>Play a game</strong>
                  <small>{totalGames} games with leaderboards, solo or in duels.</small>
                </span>
              </button>
              <Link to="/canciones" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎵
                </span>
                <span>
                  <strong>Sing &amp; Learn</strong>
                  <small>Fill the missing words in real songs, from slow ballads to fast rap.</small>
                </span>
              </Link>
              <Link to="/escenas" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎬
                </span>
                <span>
                  <strong>Scene Practice</strong>
                  <small>Real phrases from TV series and movies, from cartoons to hacker thrillers.</small>
                </span>
              </Link>
              <Link to="/pvp" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  ⚔️
                </span>
                <span>
                  <strong>Ranked PvP</strong>
                  <small>Battle another learner on the same song or scene and climb from Bronze to Master.</small>
                </span>
              </Link>
              <Link to="/duelo" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🤺
                </span>
                <span>
                  <strong>Duel</strong>
                  <small>Challenge a friend to a head-to-head word battle.</small>
                </span>
              </Link>
              <Link to="/premios" className="action-card">
                <span className="action-card__icon" aria-hidden="true">
                  🎁
                </span>
                <span>
                  <strong>Rewards</strong>
                  <small>Open chests, collect stickers and complete quests.</small>
                </span>
              </Link>
              <button type="button" className="action-card" onClick={() => selectTab('review')}>
                <span className="action-card__icon" aria-hidden="true">
                  🔁
                </span>
                <span>
                  <strong>Review</strong>
                  <small>{bugs + dueWords > 0 ? `${bugs} bugs and ${dueWords} words waiting for you.` : 'Nothing pending. Nice work!'}</small>
                </span>
              </button>
            </div>
            <h2 className="section-title">🗺️ Your progress</h2>
            <div className="overall card">
              <div className="overall__head">
                <strong>Overall course progress</strong>
                <span className="level-card__pct">{overall}%</span>
              </div>
              <div className="progress-bar progress-bar--lg">
                <span style={{ width: `${overall}%` }} />
              </div>
              <div className="level-dots">
                {LEVELS.map((m) => {
                  const lv = levels.find((l) => l.id === m.id);
                  const p = lv ? pct(lv) : 0;
                  return (
                    <Link key={m.id} to={`/nivel/${m.id}`} className="level-dot" style={{ ['--level' as string]: m.color, ['--p' as string]: `${p}%` }}>
                      <span className="level-dot__ring">{m.name}</span>
                      <small>{p}%</small>
                    </Link>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {tab === 'lessons' && (
          <>
            {resumeCard}
            <p className="muted panel-intro">
              Pick a level. Every topic has visual cards, notes, vocabulary, a hands-on lab, practice games, a dialogue, guided reading, dictation
              and a self-check. Finish each lesson by passing its <Link to="/examenes">📝 exam</Link>.
            </p>
            {levelGrid}
          </>
        )}

        {tab === 'games' && (
          <>
            <div className="quick-grid">
              <Link to="/hablar" className="game-banner game-banner--talk">
                <span className="game-banner__emoji" aria-hidden="true">
                  🎙️
                </span>
                <span>
                  <strong>Talk · voice chat with an AI partner</strong>
                  <small>A real spoken conversation with a natural voice: coffee chats, stand-ups, job interviews and more. Just speak, it listens and gently corrects you.</small>
                </span>
              </Link>
              <Link to="/escribir" className="game-banner game-banner--write">
                <span className="game-banner__emoji" aria-hidden="true">
                  ✍️
                </span>
                <span>
                  <strong>Writing · write &amp; get corrected</strong>
                  <small>Write a short text in English and get every mistake fixed and explained in Spanish.</small>
                </span>
              </Link>
              <Link to="/premios" className="game-banner game-banner--rewards">
                <span className="game-banner__emoji" aria-hidden="true">
                  🎁
                </span>
                <span>
                  <strong>Rewards · quests, chests &amp; stickers</strong>
                  <small>Every lesson, round, song, scene and duel earns XP and coins. Open chests, collect stickers for duels and climb the weekly league.</small>
                </span>
              </Link>
              <Link to="/canciones" className="game-banner game-banner--songs">
                <span className="game-banner__emoji" aria-hidden="true">
                  🎵
                </span>
                <span>
                  <strong>Sing &amp; Learn · {SONG_COUNT} songs</strong>
                  <small>Fill the missing words while the song plays. Ballads, pop, rock, hip hop and rap, rated by difficulty, with leaderboards by genre.</small>
                </span>
              </Link>
              <Link to="/escenas" className="game-banner game-banner--scenes">
                <span className="game-banner__emoji" aria-hidden="true">
                  🎬
                </span>
                <span>
                  <strong>Scene Practice · {SCENE_COUNT} scenes</strong>
                  <small>Short official clips from series and movies. Fill the gaps, learn real phrases and climb the leaderboards by genre and level.</small>
                </span>
              </Link>
              <Link to="/audiolibros" className="game-banner game-banner--books">
                <span className="game-banner__emoji" aria-hidden="true">
                  🎧
                </span>
                <span>
                  <strong>Audiobooks · English + Spanish</strong>
                  <small>Listen to stories from A1 to C2 with the Spanish version side by side. Tap any word to translate it, or share your own PDF books.</small>
                </span>
              </Link>
              <Link to="/pvp" className="game-banner game-banner--duel">
                <span className="game-banner__emoji" aria-hidden="true">
                  🏆
                </span>
                <span>
                  <strong>Ranked battles · songs &amp; scenes</strong>
                  <small>Play the same song or scene as a rival at your level. Win to climb from Bronze to Master. New season every month.</small>
                </span>
              </Link>
              <Link to="/arcade" className="game-banner game-banner--arcade">
                <span className="game-banner__emoji" aria-hidden="true">
                  🕹️
                </span>
                <span>
                  <strong>Game Arcade · {totalGames} games</strong>
                  <small>Spelling, listening, sentences, speed rounds and more. Climb the leaderboards solo or in duels.</small>
                </span>
              </Link>
              <Link to="/juego" className="game-banner">
                <span className="game-banner__emoji" aria-hidden="true">
                  ⚔️
                </span>
                <span>
                  <strong>{BOSS_GAME.name}</strong>
                  <small>Beat 10 bosses with the vocabulary of your level (A1–C2). Every right answer is an attack!</small>
                </span>
              </Link>
              <Link to="/duelo" className="game-banner game-banner--duel">
                <span className="game-banner__emoji" aria-hidden="true">
                  🤺
                </span>
                <span>
                  <strong>Online duels</strong>
                  <small>Challenge another player in real time in any of the {totalGames} games, at the same level.</small>
                </span>
              </Link>
            </div>
            <h2 className="section-title">⭐ Quick play</h2>
            <div className="mini-games">
              {featured.map((g) => (
                <Link key={g.id} to={`/arcade/${g.id}`} className="mini-game">
                  <span className="mini-game__emoji" aria-hidden="true">
                    {g.emoji}
                  </span>
                  <strong>{g.name}</strong>
                  <small className="muted">{g.blurb}</small>
                  <span className="chip-tag">{g.skill}</span>
                </Link>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link className="btn btn--ghost" to="/arcade">
                See all {totalGames} games ➜
              </Link>
            </div>
          </>
        )}

        {tab === 'review' && (
          <div className="quick-grid">
            <Link to="/repaso" className="game-banner game-banner--bugs">
              <span className="game-banner__emoji" aria-hidden="true">
                🐛
              </span>
              <span>
                <strong>Bug Hunt{bugs > 0 ? ` · ${bugs} to review` : ''}</strong>
                <small>Review the words you missed. Get them right 3 times in a row to squash them 💥.</small>
              </span>
            </Link>
            <Link to="/palabras" className="action-card">
              <span className="action-card__icon" aria-hidden="true">
                🧠
              </span>
              <span>
                <strong>Words · {dueWords} due</strong>
                <small>Learn new words in small batches and review them with spaced repetition. {learnedWords} learned so far.</small>
              </span>
            </Link>
            <Link to="/dictados" className="action-card">
              <span className="action-card__icon" aria-hidden="true">
                ✍️
              </span>
              <span>
                <strong>Dictation</strong>
                <small>Listen to a word or sentence and type it. See word by word what you got right to train your ear.</small>
              </span>
            </Link>
            <Link to="/voz" className="game-banner game-banner--voice">
              <span className="game-banner__emoji" aria-hidden="true">
                🔊
              </span>
              <span>
                <strong>Voice settings</strong>
                <small>Pick the most natural voice on your device, then listen and repeat out loud.</small>
              </span>
            </Link>
          </div>
        )}

        {tab === 'ai' && <AiTutorSetup />}
      </div>
    </div>
  );
}
