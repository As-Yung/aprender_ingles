import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Es } from '../../components/Es';
import { PROVIDERS, streamChat } from '../../core/ai/providers';
import { useAiConnection } from '../../core/ai/store';
import { useProgress } from '../../core/progress/ProgressContext';
import { readJson, writeJson } from '../../core/security/storage';
import { speak, stopSpeaking } from '../../core/speech/speech';
import { AiTutorSetup } from '../ai-tutor/AiTutorPage';
import { copyText } from '../ai-tutor/AskAiPanel';
import { newRef, reportActivity } from '../rewards/events';
import {
  buildChatPrompt,
  buildSystemPrompt,
  buildUserMessage,
  countWords,
  diffWords,
  FREE_PROMPT_ID,
  getPrompt,
  HISTORY_KEY,
  HISTORY_MAX,
  MAX_CHARS,
  MIN_WORDS,
  parseCorrection,
  promptsFor,
  quickCheck,
  TYPE_ES,
  WRITING_LEVELS,
  type Correction,
  type HistoryEntry,
  type WritingLevel,
} from './writing';
import './writing.css';

const PREFS_KEY = 'writing.prefs';
const DRAFT_KEY = 'writing.draft';
const AI_TIMEOUT_MS = 90_000;

interface Prefs {
  level: WritingLevel;
  promptId: string;
}

function loadPrefs(): Prefs {
  const p = readJson<Partial<Prefs>>('local', PREFS_KEY, {});
  const level = WRITING_LEVELS.includes(p.level as WritingLevel) ? (p.level as WritingLevel) : 'A2';
  const promptId = typeof p.promptId === 'string' && (p.promptId === FREE_PROMPT_ID || getPrompt(p.promptId)) ? p.promptId : FREE_PROMPT_ID;
  return { level, promptId };
}

function loadHistory(): HistoryEntry[] {
  const h = readJson<unknown>('local', HISTORY_KEY, []);
  return Array.isArray(h) ? (h as HistoryEntry[]).filter((e) => e && typeof e.text === 'string' && e.result).slice(0, HISTORY_MAX) : [];
}

export default function WritingPage() {
  const conn = useAiConnection();
  const { recordActivity } = useProgress();
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [text, setText] = useState(() => readJson<string>('local', DRAFT_KEY, ''));
  const [result, setResult] = useState<Correction | null>(null);
  const [checkedText, setCheckedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showChanges, setShowChanges] = useState(true);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const abortRef = useRef<AbortController | null>(null);
  const rewardedRef = useRef(new Set<string>());
  const resultRef = useRef<HTMLElement>(null);

  const hasKey = Boolean(conn && conn.mode === 'key' && conn.apiKey);
  const chatMode = Boolean(conn && conn.mode === 'chat');
  const prompt = getPrompt(prefs.promptId);
  const words = countWords(text);
  const tooShort = words < MIN_WORDS;

  const setPrefs = (p: Partial<Prefs>) =>
    setPrefsState((old) => {
      const next = { ...old, ...p };
      writeJson('local', PREFS_KEY, next);
      return next;
    });

  useEffect(() => writeJson('local', DRAFT_KEY, text), [text]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const finish = (r: Correction, checked: string) => {
    setResult(r);
    setCheckedText(checked);
    setShowChanges(true);
    const entry: HistoryEntry = { id: newRef(), at: Date.now(), level: prefs.level, promptId: prefs.promptId, text: checked, result: r };
    setHistory((old) => {
      const next = [entry, ...old.filter((e) => e.text !== checked || e.result.source !== r.source)].slice(0, HISTORY_MAX);
      writeJson('local', HISTORY_KEY, next);
      return next;
    });
    // Reward a real piece of writing once (not every re-check of the same text).
    const key = checked.trim().toLowerCase();
    if (countWords(checked) >= MIN_WORDS && !rewardedRef.current.has(key)) {
      rewardedRef.current.add(key);
      recordActivity();
      reportActivity('game');
    }
    setTimeout(() => resultRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50);
  };

  const runQuick = () => {
    setError('');
    setNotice('');
    finish(quickCheck(text), text);
  };

  const runAi = async () => {
    if (!conn || !hasKey) return;
    setError('');
    setNotice('');
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timer = window.setTimeout(() => ctrl.abort(), AI_TIMEOUT_MS);
    const checked = text;
    let raw = '';
    try {
      await streamChat({
        provider: conn.provider,
        apiKey: conn.apiKey,
        model: conn.model,
        system: buildSystemPrompt(prefs.level),
        turns: [{ role: 'user', text: buildUserMessage(checked, prompt) }],
        signal: ctrl.signal,
        maxTokens: 6000,
        onText: (c) => (raw += c),
      });
      const parsed = parseCorrection(raw, checked);
      if (!parsed) {
        setNotice("The AI's answer came in a format the app couldn't read, so here is the quick check instead. Try again or pick another model.");
        finish(quickCheck(checked), checked);
      } else {
        finish(parsed, checked);
      }
    } catch (e) {
      if (ctrl.signal.aborted && abortRef.current === ctrl) setError('The AI took too long to answer. Try again, or use the quick check.');
      else if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : 'Something went wrong with the AI.');
    } finally {
      window.clearTimeout(timer);
      if (abortRef.current === ctrl) abortRef.current = null;
      setBusy(false);
    }
  };

  const openChat = async () => {
    if (!conn) return;
    const info = PROVIDERS[conn.provider];
    const p = buildChatPrompt(text, prefs.level, prompt);
    const copied = await copyText(p);
    window.open(info.chatUrl(p), '_blank', 'noopener,noreferrer');
    setNotice(
      info.prefills
        ? `Opened ${info.name} in a new tab with your text and the instructions to correct it in Spanish.`
        : copied
          ? `Copied! Paste it in ${info.name} (Ctrl+V / ⌘V) in the tab that just opened.`
          : `Opened ${info.name}. Your browser blocked copying, so copy your text by hand.`,
    );
    // The in-app quick check still runs, so the learner sees something here too.
    finish(quickCheck(text), text);
  };

  const cancel = () => {
    const c = abortRef.current;
    abortRef.current = null;
    c?.abort();
    setBusy(false);
  };

  const useCorrected = () => {
    if (!result) return;
    setText(result.corrected);
    setResult(null);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const newText = () => {
    setText('');
    setResult(null);
    setNotice('');
    setError('');
  };

  const openEntry = (e: HistoryEntry) => {
    setText(e.text);
    setPrefs({ level: e.level, promptId: getPrompt(e.promptId) ? e.promptId : FREE_PROMPT_ID });
    setResult(e.result);
    setCheckedText(e.text);
    setTimeout(() => resultRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50);
  };

  const target = prompt?.words;

  return (
    <div className="writing-page">
      <section className="hero hero--compact">
        <p className="eyebrow">Writing practice</p>
        <h1>✍️ Write &amp; get corrected</h1>
        <p className="hero__lead">Write a short text in English. You get every mistake fixed and explained in Spanish, so you learn the rule, not just the answer.</p>
        <Es text="Escribe un texto corto en inglés. Recibirás cada error corregido y explicado en español, para que aprendas la regla y no solo la respuesta." />
      </section>

      <section className="card">
        <h2 className="section-title">1. Choose a topic</h2>
        <h3 className="writing-label">Your level</h3>
        <div className="writing-chips">
          {WRITING_LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              className={`chip${prefs.level === l ? ' is-selected' : ''}`}
              aria-pressed={prefs.level === l}
              onClick={() => setPrefs({ level: l, promptId: prefs.promptId === FREE_PROMPT_ID ? FREE_PROMPT_ID : (promptsFor(l)[0]?.id ?? FREE_PROMPT_ID) })}
            >
              {l}
            </button>
          ))}
        </div>
        <h3 className="writing-label">Topic</h3>
        <div className="writing-prompts">
          <button
            type="button"
            className={`writing-prompt${prefs.promptId === FREE_PROMPT_ID ? ' is-selected' : ''}`}
            aria-pressed={prefs.promptId === FREE_PROMPT_ID}
            onClick={() => setPrefs({ promptId: FREE_PROMPT_ID })}
          >
            <strong>🆓 Free topic</strong>
            <small>Write about anything you want.</small>
          </button>
          {promptsFor(prefs.level).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`writing-prompt${prefs.promptId === p.id ? ' is-selected' : ''}`}
              aria-pressed={prefs.promptId === p.id}
              onClick={() => setPrefs({ promptId: p.id })}
            >
              <strong>{p.title}</strong>
              <small>
                {p.words[0]}–{p.words[1]} words
              </small>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">2. Write</h2>
        {prompt ? (
          <div className="writing-task">
            <p>
              <strong>{prompt.title}:</strong> {prompt.task}
            </p>
            <Es text={prompt.es} level={prefs.level} />
          </div>
        ) : (
          <p className="writing-task">Write about anything: your day, your work, a project, an opinion…</p>
        )}
        <label className="sr-only" htmlFor="writing-text">
          Your text in English
        </label>
        <textarea
          id="writing-text"
          className="writing-text"
          value={text}
          maxLength={MAX_CHARS}
          rows={9}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          lang="en"
          placeholder="Start writing in English here…"
          onChange={(e) => setText(e.target.value)}
          disabled={busy}
          data-ai-private
        />
        <p className="writing-count" aria-live="polite">
          {words} {words === 1 ? 'word' : 'words'}
          {target ? ` · goal ${target[0]}–${target[1]}` : ''}
          {text.length > MAX_CHARS * 0.9 ? ` · ${MAX_CHARS - text.length} characters left` : ''}
        </p>

        <div className="writing-actions">
          {hasKey && (
            <button type="button" className="btn btn--big" disabled={busy || tooShort} onClick={() => void runAi()}>
              {busy ? 'Checking…' : `✨ Check with ${PROVIDERS[conn!.provider].name}`}
            </button>
          )}
          {chatMode && (
            <button type="button" className="btn btn--big" disabled={tooShort} onClick={() => void openChat()}>
              ↗ Correct it in {PROVIDERS[conn!.provider].name}
            </button>
          )}
          <button type="button" className={`btn${hasKey || chatMode ? ' btn--ghost' : ' btn--big'}`} disabled={busy || tooShort} onClick={runQuick}>
            ⚡ Quick check
          </button>
          {busy && (
            <button type="button" className="btn btn--ghost" onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
        {tooShort && text.trim() && <p className="writing-hint">Write at least {MIN_WORDS} words to check your text.</p>}
        {!hasKey && (
          <details className="writing-connect">
            <summary>
              {chatMode ? '🔑 Want the corrections right here? Connect your AI with an API key' : '🤖 Connect an AI for full corrections (recommended)'}
            </summary>
            <p>
              <strong>Quick check</strong> finds the most common mistakes and works without an AI. For a full correction (score, every mistake, a
              better version) connect Claude, ChatGPT or Gemini with an <strong>API key</strong>. Gemini gives free keys.
            </p>
            <Es
              block
              text="La revisión rápida encuentra los errores más típicos sin IA. Para una corrección completa (nota, todos los errores y una versión mejorada) conecta Claude, ChatGPT o Gemini con una API key. Gemini da claves gratis. La clave solo queda en memoria hasta que cierres sesión."
            />
            <AiTutorSetup />
          </details>
        )}
        {error && (
          <p className="writing-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="writing-notice">{notice}</p>}
      </section>

      {result && (
        <section className="card writing-result" ref={resultRef} aria-live="polite">
          <div className="writing-result__head">
            <h2 className="section-title">{result.source === 'ai' ? '3. Your correction' : '3. Quick check'}</h2>
            {result.score !== undefined && (
              <span className={`writing-score writing-score--${result.score >= 85 ? 'great' : result.score >= 60 ? 'ok' : 'low'}`}>
                {result.score}/100
                {result.levelGuess && <small> · looks like {result.levelGuess}</small>}
              </span>
            )}
          </div>
          {result.summaryEs && (
            <p className="writing-summary" lang="es">
              {result.summaryEs}
            </p>
          )}

          <div className="writing-corrected">
            <div className="writing-corrected__bar">
              <h3 className="writing-label">Corrected text</h3>
              <button type="button" className="btn btn--small btn--ghost" onClick={() => setShowChanges((v) => !v)}>
                {showChanges ? 'Show clean text' : 'Show changes'}
              </button>
              <button type="button" className="btn btn--small btn--ghost" onClick={() => void speak(result.corrected)}>
                🔊 Listen
              </button>
            </div>
            <p className="writing-diff" lang="en">
              {showChanges
                ? diffWords(checkedText, result.corrected).map((p, i) =>
                    p.kind === 'same' ? (
                      <span key={i}>{p.text}</span>
                    ) : p.kind === 'del' ? (
                      <del key={i}>{p.text}</del>
                    ) : (
                      <ins key={i}>{p.text}</ins>
                    ),
                  )
                : result.corrected}
            </p>
          </div>

          <h3 className="writing-label">
            {result.mistakes.length ? `Mistakes explained (${result.mistakes.length})` : 'Mistakes explained'}
          </h3>
          {result.mistakes.length ? (
            <ol className="writing-mistakes">
              {result.mistakes.map((m, i) => (
                <li key={i} className="writing-mistake">
                  <p className="writing-mistake__fix">
                    {m.original && <del>{m.original}</del>}
                    {m.original && m.fix && <span aria-hidden="true"> → </span>}
                    {m.fix && <ins>{m.fix}</ins>}
                    <span className="writing-tag">{TYPE_ES[m.type]}</span>
                  </p>
                  {m.explanationEs && (
                    <p className="writing-mistake__why" lang="es">
                      {m.explanationEs}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="writing-none">🎉 No mistakes found. ¡Muy bien!</p>
          )}

          {result.better && (
            <div className="writing-better">
              <div className="writing-corrected__bar">
                <h3 className="writing-label">How a native speaker might write it</h3>
                <button type="button" className="btn btn--small btn--ghost" onClick={() => void speak(result.better!)}>
                  🔊 Listen
                </button>
              </div>
              <p lang="en">{result.better}</p>
            </div>
          )}

          {result.tipsEs.length > 0 && (
            <div className="writing-tips">
              <h3 className="writing-label">Tips</h3>
              <ul lang="es">
                {result.tipsEs.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="writing-actions">
            <button type="button" className="btn" onClick={useCorrected}>
              ✏️ Keep editing the corrected text
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => void copyText(result.corrected).then((ok) => setNotice(ok ? 'Corrected text copied.' : 'Your browser blocked copying.'))}
            >
              📋 Copy
            </button>
            <button type="button" className="btn btn--ghost" onClick={newText}>
              🆕 New text
            </button>
          </div>
          {result.source === 'quick' && !hasKey && (
            <p className="writing-hint">
              The quick check only knows the most common mistakes. For a complete correction connect an AI above or in the <Link to="/ia">AI tutor</Link>.
            </p>
          )}
        </section>
      )}

      {history.length > 0 && (
        <details className="card writing-history">
          <summary>
            <strong>Your past texts ({history.length})</strong> <small>saved only on this device</small>
          </summary>
          <ul>
            {history.map((e) => (
              <li key={e.id}>
                <button type="button" className="writing-history__item" onClick={() => openEntry(e)}>
                  <span>
                    {new Date(e.at).toLocaleDateString()} · {e.level} · {getPrompt(e.promptId)?.title ?? 'Free topic'}
                  </span>
                  <small>{e.text.slice(0, 90)}{e.text.length > 90 ? '…' : ''}</small>
                  <span className="writing-history__meta">
                    {e.result.score !== undefined ? `${e.result.score}/100` : 'quick'} · {e.result.mistakes.length} fixes
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn--small btn--ghost"
            onClick={() => {
              setHistory([]);
              writeJson('local', HISTORY_KEY, []);
            }}
          >
            Clear history
          </button>
        </details>
      )}
    </div>
  );
}
