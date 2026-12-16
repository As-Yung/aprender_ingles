import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Es } from '../../components/Es';
import { streamChat, type ChatTurn } from '../../core/ai/providers';
import { useAiConnection } from '../../core/ai/store';
import { useProgress } from '../../core/progress/ProgressContext';
import { readJson, writeJson } from '../../core/security/storage';
import { speak as browserSpeak, stopSpeaking } from '../../core/speech/speech';
import { AiTutorSetup } from '../ai-tutor/AiTutorPage';
import { aiPrefetch, aiSpeak, aiStop, aiSupported, aiUnlockAudio, aiWarmUp, aiWarmUpEar, onModelProgress } from '../audiobooks/ai/client';
import { reportActivity } from '../rewards/events';
import { canHear, canHearWith, defaultEngine, isBrave, listenTurn, type Engine, type TurnListener } from './listen';
import {
  buildSystemPrompt,
  cleanForSpeech,
  FEEDBACK_CUE,
  getScenario,
  isTalkVoice,
  MAX_TURNS_SENT,
  OPENING_CUE,
  SCENARIOS,
  TALK_LEVELS,
  TALK_VOICES,
  takeSentences,
  talkModels,
  isSameTurn,
  type TalkLevel,
} from './talk';
import './voice-chat.css';

type Phase = 'setup' | 'loading' | 'thinking' | 'speaking' | 'listening' | 'transcribing' | 'paused' | 'ended';

interface Prefs {
  level: TalkLevel;
  scenario: string;
  voice: string;
  speed: number;
  showText: boolean;
}

const PREFS_KEY = 'talk.prefs';
const AI_TIMEOUT_MS = 25_000;
const DEFAULT_PREFS: Prefs = { level: 'A2', scenario: 'free', voice: 'af_heart', speed: 1, showText: false };

function loadPrefs(): Prefs {
  const p = readJson<Partial<Prefs>>('local', PREFS_KEY, {});
  return {
    level: TALK_LEVELS.includes(p.level as TalkLevel) ? (p.level as TalkLevel) : DEFAULT_PREFS.level,
    scenario: typeof p.scenario === 'string' ? getScenario(p.scenario).id : DEFAULT_PREFS.scenario,
    voice: isTalkVoice(p.voice) ? p.voice : DEFAULT_PREFS.voice,
    speed: typeof p.speed === 'number' && p.speed >= 0.7 && p.speed <= 1.2 ? p.speed : DEFAULT_PREFS.speed,
    showText: p.showText === true,
  };
}

const STATUS: Record<Phase, string> = {
  setup: '',
  loading: 'Getting ready…',
  thinking: 'Thinking…',
  speaking: 'Speaking… (tap to interrupt)',
  listening: 'Your turn: speak now',
  transcribing: 'Got it, one second…',
  paused: 'Tap the microphone when you are ready',
  ended: 'Call ended',
};

export default function VoiceChatPage() {
  const conn = useAiConnection();
  const { recordActivity } = useProgress();
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [phase, setPhase] = useState<Phase>('setup');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [botLive, setBotLive] = useState('');
  const [heard, setHeard] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modelProgress, setModelProgress] = useState<{ model: string; p: number } | null>(null);
  const [engine, setEngineState] = useState<Engine>(defaultEngine);
  const engineRef = useRef(engine);
  const setEngine = (e: Engine) => {
    engineRef.current = e;
    setEngineState(e);
  };
  const [feedback, setFeedback] = useState('');
  const [previewing, setPreviewing] = useState(false);

  const turnsRef = useRef<ChatTurn[]>([]);
  const callRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const listenerRef = useRef<TurnListener | null>(null);
  const emptyRef = useRef(0);
  const rewardedRef = useRef(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const ready = Boolean(conn && conn.mode === 'key' && conn.apiKey);
  const hears = canHear();
  const brave = isBrave();
  const scenario = getScenario(prefs.scenario);
  const inCall = phase !== 'setup' && phase !== 'ended';
  const userTurns = turns.filter((t) => t.role === 'user').length;

  const setPrefs = (p: Partial<Prefs>) =>
    setPrefsState((old) => {
      const next = { ...old, ...p };
      writeJson('local', PREFS_KEY, next);
      return next;
    });

  useEffect(() => onModelProgress((model, p) => (model === 'voice' || model === 'ear') && setModelProgress({ model, p })), []);

  const setTurnsBoth = (t: ChatTurn[]) => {
    turnsRef.current = t;
    setTurns(t);
  };

  const stopEverything = useCallback(() => {
    callRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    listenerRef.current?.cancel();
    listenerRef.current = null;
    aiStop();
    stopSpeaking();
  }, []);

  // Leaving the page hangs up.
  useEffect(() => stopEverything, [stopEverything]);

  /** Speaks one sentence with the natural voice (browser voice only if the AI voice fails). */
  const say = async (text: string) => {
    const { speed, voice } = prefsRef.current;
    try {
      await aiSpeak(text, speed, voice);
    } catch {
      await browserSpeak(text, { rate: speed });
    }
  };

  const giveReward = () => {
    if (rewardedRef.current) return;
    if (turnsRef.current.filter((t) => t.role === 'user').length < 3) return;
    rewardedRef.current = true;
    recordActivity();
    reportActivity('game');
  };

  /** Asks the AI for the next line and speaks it sentence by sentence while it streams. */
  const botTurn = async (cue?: string) => {
    if (!conn || conn.mode !== 'key') return;
    const my = ++callRef.current;
    const live = () => my === callRef.current;
    setPhase('thinking');
    setBotLive('');
    setError('');
    const history = turnsRef.current.slice(-MAX_TURNS_SENT);
    // The first message must come from the user: the hidden opening cue starts every call.
    const sent: ChatTurn[] = [{ role: 'user', text: OPENING_CUE }, ...history];
    if (history[0]?.role === 'user') sent.splice(1, 0, { role: 'assistant', text: 'Hi!' });
    if (cue) sent.push({ role: 'user', text: cue });

    const queue: string[] = [];
    let streamDone = false;
    let wake: (() => void) | null = null;
    const notify = () => {
      wake?.();
      wake = null;
    };
    const player = (async () => {
      for (;;) {
        if (!live()) return;
        const next = queue.shift();
        if (next) {
          if (queue[0]) aiPrefetch([queue[0]], prefsRef.current.speed, prefsRef.current.voice);
          setPhase('speaking');
          await say(next);
          continue;
        }
        if (streamDone) return;
        await new Promise<void>((r) => (wake = r));
      }
    })();

    let full = '';
    let buf = '';
    const onText = (chunk: string) => {
      if (!live()) return;
      full += chunk;
      buf += chunk;
      const { sentences, rest } = takeSentences(buf);
      buf = rest;
      for (const s of sentences.map(cleanForSpeech).filter(Boolean)) {
        queue.push(s);
        // Start generating the voice for it right away.
        aiPrefetch([s], prefsRef.current.speed, prefsRef.current.voice);
      }
      if (sentences.length) notify();
      setBotLive(cleanForSpeech(full));
    };
    const models = talkModels(conn.provider, conn.model);
    try {
      for (let i = 0; ; i++) {
        const ac = new AbortController();
        abortRef.current = ac;
        let timedOut = false;
        const timer = setTimeout(() => {
          timedOut = true;
          ac.abort();
        }, AI_TIMEOUT_MS);
        try {
          await streamChat({
            provider: conn.provider,
            apiKey: conn.apiKey,
            model: models[i]!,
            system: buildSystemPrompt(prefsRef.current.level, getScenario(prefsRef.current.scenario)),
            turns: sent,
            signal: ac.signal,
            maxTokens: 1500,
            fast: true,
            onText,
          });
          break;
        } catch (e) {
          if (!live()) return;
          const err = timedOut ? new Error('The AI took too long to answer.') : e instanceof Error ? e : new Error(String(e));
          // Busy, overloaded, slow or unavailable model: try the next one (only if nothing was said yet).
          if (full || i >= models.length - 1 || /rejected/i.test(err.message)) throw err;
        } finally {
          clearTimeout(timer);
        }
      }
    } catch (e) {
      if (!live()) return;
      streamDone = true;
      notify();
      setError(e instanceof Error ? e.message : 'The AI did not answer. Try again.');
      setPhase('paused');
      return;
    }
    if (!live()) return;
    for (const s of takeSentences(buf, true).sentences.map(cleanForSpeech).filter(Boolean)) queue.push(s);
    streamDone = true;
    notify();
    const text = cleanForSpeech(full);
    if (cue === FEEDBACK_CUE) setFeedback(text);
    else if (text) setTurnsBoth([...turnsRef.current, { role: 'assistant', text }]);
    await player;
    if (!live()) return;
    setBotLive('');
    if (cue === FEEDBACK_CUE) {
      setPhase('ended');
      return;
    }
    if (!text) {
      setError('The AI gave an empty answer. Tap the microphone to try again.');
      setPhase('paused');
      return;
    }
    startListening();
  };

  const startListening = () => {
    const my = callRef.current;
    if (!hears) {
      setPhase('paused');
      return;
    }
    setHeard('');
    setPhase('listening');
    listenerRef.current = listenTurn({
      onInterim: (t) => my === callRef.current && setHeard(t),
      onTranscribing: () => my === callRef.current && setPhase('transcribing'),
      onError: (msg, code) => {
        if (my !== callRef.current) return;
        listenerRef.current = null;
        // The browser's online speech service is blocked (Brave) or down: use Whisper in the page.
        if (code === 'network' && engineRef.current === 'browser' && canHearWith('whisper')) {
          setEngine('whisper');
          setError('');
          setNotice("Your browser blocked its speech service, so Talk switched to its own listener. The first time it downloads once (about 80 MB).");
          startListening();
          return;
        }
        setError(msg === 'Speech recognition service not reachable.' ? 'Speech recognition is not reachable. Check your internet, or open the app in Chrome or Edge.' : msg);
        setPhase('paused');
      },
      onDone: (t) => {
        if (my !== callRef.current) return;
        listenerRef.current = null;
        const text = t.trim();
        if (!text) {
          // Nothing heard: try once more, then wait for a tap.
          emptyRef.current++;
          if (emptyRef.current < 2) startListening();
          else setPhase('paused');
          return;
        }
        emptyRef.current = 0;
        setNotice('');
        setHeard('');
        const last = turnsRef.current[turnsRef.current.length - 1];
        // The bot didn't answer the last line and the learner said the same again: send it once.
        if (!(last?.role === 'user' && isSameTurn(last.text, text))) setTurnsBoth([...turnsRef.current, { role: 'user', text }]);
        void botTurn();
      },
    }, engineRef.current);
  };

  const startCall = async () => {
    setError('');
    setFeedback('');
    setTurnsBoth([]);
    rewardedRef.current = false;
    emptyRef.current = 0;
    const my = ++callRef.current;
    await aiUnlockAudio();
    setPhase('loading');
    try {
      await aiWarmUp(prefsRef.current.voice);
    } catch {
      setError('The natural voice could not load on this device, so a browser voice will be used.');
    }
    if (engineRef.current === 'whisper') {
      try {
        await aiWarmUpEar();
      } catch {
        if (my === callRef.current) setError('The speech recognizer could not load. Open the app in Chrome or Edge.');
      }
    }
    if (my !== callRef.current) return;
    setModelProgress(null);
    void botTurn();
  };

  const endCall = () => {
    stopEverything();
    giveReward();
    setBotLive('');
    setHeard('');
    setPhase('ended');
  };

  /** The big round button: interrupt the bot, finish my turn, or start talking again. */
  const mainButton = () => {
    if (phase === 'speaking' || phase === 'thinking') {
      stopEverything();
      setBotLive('');
      emptyRef.current = 0;
      startListening();
    } else if (phase === 'listening') {
      listenerRef.current?.finish();
    } else if (phase === 'paused') {
      setError('');
      emptyRef.current = 0;
      // If the last line is the learner's (e.g. the AI failed), ask the AI again.
      if (turnsRef.current[turnsRef.current.length - 1]?.role === 'user') void botTurn();
      else startListening();
    }
  };

  const askFeedback = async () => {
    await aiUnlockAudio();
    void botTurn(FEEDBACK_CUE);
  };

  const preview = async () => {
    setPreviewing(true);
    try {
      await aiUnlockAudio();
      await say("Hi! I'm ready to practice English with you. How's it going?");
    } finally {
      setPreviewing(false);
      setModelProgress(null);
    }
  };

  const mainLabel =
    phase === 'listening' ? "I'm done" : phase === 'speaking' || phase === 'thinking' ? 'Interrupt' : phase === 'paused' ? 'Talk' : '';

  return (
    <div className="talk-page">
      <nav className="breadcrumb">
        <Link to="/">Home</Link> › Talk
      </nav>
      <section className="hero hero--compact">
        <p className="eyebrow">Voice practice</p>
        <h1>🎙️ Talk with an AI partner</h1>
        <p className="hero__lead">
          A real voice conversation, like a phone call. Just speak: the bot listens, answers with a natural voice and gently corrects your mistakes.
        </p>
        <Es text="Una conversación 100% por voz, como una llamada. Habla y el bot te escucha, te responde con una voz natural y te corrige con suavidad." />
      </section>

      {!ready && (
        <section className="card talk-connect">
          <h2 className="section-title">1. Connect an AI with an API key</h2>
          <p>
            The bot's brain is your own AI. Choose <strong>API key</strong> mode below. <strong>Gemini</strong> gives free keys, so it's the easiest
            option.
          </p>
          <Es
            block
            text="El cerebro del bot es tu propia IA. Elige el modo «API key». Gemini da claves gratis en aistudio.google.com, así que es lo más fácil. La clave solo queda en memoria hasta que cierres sesión."
          />
          <AiTutorSetup />
        </section>
      )}

      {!hears && (
        <p className="talk-warn" role="alert">
          ⚠️ This browser can't hear your voice. Open the app in <strong>Chrome</strong> or <strong>Edge</strong>.
        </p>
      )}
      {hears && brave && (
        <p className="talk-warn">
          🦁 You're using Brave, which blocks the usual speech service. Talk will use its own listener instead (it downloads once, about 80 MB,
          and takes a second to understand you). In <strong>Chrome</strong> or <strong>Edge</strong> it answers a bit faster.
        </p>
      )}
      {!aiSupported() && <p className="talk-warn">⚠️ This browser can't run the natural voice, so a browser voice will be used.</p>}

      {(phase === 'setup' || phase === 'ended') && (
        <section className="card talk-setup" aria-disabled={!ready}>
          <h2 className="section-title">{ready ? 'Set up your call' : '2. Set up your call'}</h2>

          <h3 className="talk-label">Your level</h3>
          <div className="talk-chips">
            {TALK_LEVELS.map((l) => (
              <button key={l} type="button" className={`chip${prefs.level === l ? ' is-selected' : ''}`} onClick={() => setPrefs({ level: l })}>
                {l}
              </button>
            ))}
          </div>

          <h3 className="talk-label">Situation</h3>
          <div className="talk-scenarios">
            {SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`talk-scenario${prefs.scenario === s.id ? ' is-selected' : ''}`}
                onClick={() => setPrefs({ scenario: s.id })}
                aria-pressed={prefs.scenario === s.id}
                title={s.titleEs}
              >
                <span aria-hidden="true">{s.icon}</span>
                <strong>{s.title}</strong>
              </button>
            ))}
          </div>

          <div className="talk-voice-row">
            <label>
              <span className="talk-label">Voice</span>
              <select value={prefs.voice} onChange={(e) => setPrefs({ voice: e.target.value })}>
                {TALK_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="talk-label">Speed · {prefs.speed.toFixed(1)}×</span>
              <input
                type="range"
                min={0.7}
                max={1.2}
                step={0.1}
                value={prefs.speed}
                onChange={(e) => setPrefs({ speed: Number(e.target.value) })}
              />
            </label>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => void preview()} disabled={previewing}>
              {previewing ? '🔊 …' : '🔊 Hear it'}
            </button>
          </div>
          {modelProgress !== null && modelProgress.p < 1 && <Progress model={modelProgress.model} value={modelProgress.p} />}

          <label className="talk-toggle">
            <input type="checkbox" checked={prefs.showText} onChange={(e) => setPrefs({ showText: e.target.checked })} />
            Show the text of the conversation (off = voice only)
          </label>

          <button type="button" className="btn btn--big btn--block talk-start" disabled={!ready} onClick={() => void startCall()}>
            📞 {phase === 'ended' ? 'Start a new call' : 'Start the call'}
          </button>
          <p className="talk-hint">
            The first time, the natural voice downloads once (about 90 MB) and then works fast. Use headphones for the best result. Your browser turns your voice into text, and only that text goes to your AI; nothing is saved.
          </p>
        </section>
      )}

      {phase !== 'setup' && (
        <section className={`card talk-call talk-call--${phase}`} aria-live="polite">
          <p className="talk-scene">
            {scenario.icon} {scenario.title} · {prefs.level}
          </p>
          <button
            type="button"
            className="talk-orb"
            onClick={mainButton}
            disabled={!inCall || phase === 'loading' || phase === 'transcribing'}
            aria-label={mainLabel || STATUS[phase]}
          >
            <span className="talk-orb__ring" aria-hidden="true" />
            <span className="talk-orb__icon" aria-hidden="true">
              {phase === 'listening' ? '🎙️' : phase === 'speaking' ? '🔊' : phase === 'thinking' || phase === 'loading' || phase === 'transcribing' ? '💭' : phase === 'ended' ? '✅' : '🎤'}
            </span>
          </button>
          <p className="talk-status">{STATUS[phase]}</p>
          {mainLabel && <p className="talk-sub">Tap the circle: {mainLabel.toLowerCase()}</p>}
          {(phase === 'loading' || phase === 'transcribing') && modelProgress !== null && modelProgress.p < 1 && (
            <Progress model={modelProgress.model} value={modelProgress.p} />
          )}
          {phase === 'listening' && heard && <p className="talk-heard">“{heard}”</p>}
          {prefs.showText && botLive && <p className="talk-bot-live">{botLive}</p>}
          {notice && <p className="talk-sub">{notice}</p>}
          {error && (
            <p className="talk-error" role="alert">
              {error}
            </p>
          )}
          {inCall && (
            <button type="button" className="btn btn--bad talk-hangup" onClick={endCall}>
              📵 End call
            </button>
          )}
          {phase === 'ended' && userTurns >= 2 && !feedback && (
            <button type="button" className="btn btn--ok" onClick={() => void askFeedback()}>
              🧑‍🏫 How did I do? (spoken feedback)
            </button>
          )}
          {feedback && (
            <div className="talk-feedback">
              <h3>Your coach says</h3>
              <p>{feedback}</p>
            </div>
          )}
        </section>
      )}

      {prefs.showText && turns.length > 0 && (
        <section className="card talk-transcript" data-ai-private>
          <h2 className="section-title">Conversation</h2>
          <ol>
            {turns.map((t, i) => (
              <li key={i} className={`talk-line talk-line--${t.role}`}>
                <strong>{t.role === 'user' ? 'You' : 'Bot'}</strong> {t.text}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Progress({ value, model }: { value: number; model: string }) {
  return (
    <div className="talk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <span style={{ width: `${Math.round(value * 100)}%` }} />
      <small>
        Downloading {model === 'ear' ? 'the speech recognizer' : 'the natural voice'}… {Math.round(value * 100)}%
      </small>
    </div>
  );
}
