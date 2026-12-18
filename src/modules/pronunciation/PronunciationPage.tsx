import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { isLevelId, LEVELS, loadLevel } from '../../content';
import type { LevelId } from '../../content/types';
import { useProgress } from '../../core/progress/ProgressContext';
import { readJson, writeJson } from '../../core/security/storage';
import { reportActivity } from '../rewards/events';
import { PronunciationDrill, type DrillPhrase } from './PronunciationDrill';
import { levelPhrases, pick } from './phrases';

const LEVEL_KEY = 'ai.pronunciation.level';
const SET_SIZE = 6;

/** /pronunciacion: say phrases out loud and see which words were not clear. */
export default function PronunciationPage() {
  const { recordActivity } = useProgress();
  const [levelId, setLevelId] = useState<LevelId>(() => {
    const saved = readJson<string>('local', LEVEL_KEY, 'a1');
    return isLevelId(saved) ? saved : 'a1';
  });
  const [pool, setPool] = useState<DrillPhrase[]>([]);
  const [round, setRound] = useState(0);
  const [own, setOwn] = useState('');
  const [ownPhrase, setOwnPhrase] = useState<DrillPhrase[] | null>(null);

  useEffect(() => {
    let alive = true;
    writeJson('local', LEVEL_KEY, levelId);
    void loadLevel(levelId).then((l) => alive && setPool(levelPhrases(l)));
    return () => {
      alive = false;
    };
  }, [levelId]);

  const phrases = useMemo(() => pick(pool, SET_SIZE), [pool, round]);

  return (
    <div className="page">
      <p className="eyebrow">Learn</p>
      <h1 className="section-title">🗣️ Pronunciation</h1>
      <p>
        Say a phrase out loud and see which words came out clear (green), almost (yellow) or not understood (red). Tap any
        word to hear how it sounds. Lessons also have a Pronunciation section with their own phrases.
      </p>

      <div className="card">
        <div className="row" role="group" aria-label="Level">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`btn${l.id === levelId && !ownPhrase ? '' : ' btn--ghost'}`}
              onClick={() => {
                setOwnPhrase(null);
                setLevelId(l.id);
                setRound((r) => r + 1);
              }}
            >
              {l.name}
            </button>
          ))}
          <button type="button" className="btn btn--ghost" onClick={() => { setOwnPhrase(null); setRound((r) => r + 1); }}>
            🔀 New phrases
          </button>
        </div>
        <form
          className="pron-own"
          style={{ marginTop: 'var(--space-3)' }}
          onSubmit={(e) => {
            e.preventDefault();
            const t = own.trim().replace(/\s+/g, ' ');
            if (/[a-z]/i.test(t)) setOwnPhrase([{ en: t }]);
          }}
        >
          <input
            className="input"
            value={own}
            maxLength={160}
            onChange={(e) => setOwn(e.target.value)}
            placeholder="Or type your own English sentence…"
            aria-label="Your own sentence"
            spellCheck={false}
          />
          <button className="btn btn--ghost" type="submit">
            Practise it
          </button>
        </form>
      </div>

      {ownPhrase ? (
        <PronunciationDrill key={`own-${ownPhrase[0]!.en}`} phrases={ownPhrase} restartLabel="Say it again" onFinish={() => recordActivity()} />
      ) : phrases.length ? (
        <PronunciationDrill
          key={`${levelId}-${round}`}
          phrases={phrases}
          level={levelId}
          onFinish={() => {
            recordActivity();
            reportActivity('game');
          }}
        />
      ) : (
        <div className="card">Loading phrases…</div>
      )}

      <p className="muted" style={{ marginTop: 'var(--space-4)' }}>
        Tip: speak at a normal speed, close to the microphone, in a quiet place. Choose your voice and speed in{' '}
        <Link to="/voz">Voice</Link>.
      </p>
    </div>
  );
}
