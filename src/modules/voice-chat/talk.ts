/**
 * Pure helpers for the voice-only conversation practice ("Talk", /hablar).
 * No DOM here, so everything is easy to test.
 */
export const TALK_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type TalkLevel = (typeof TALK_LEVELS)[number];

export interface Scenario {
  id: string;
  icon: string;
  title: string;
  titleEs: string;
  /** Who the bot is and what the call is about (goes into the system prompt). */
  role: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'free',
    icon: '💬',
    title: 'Free chat',
    titleEs: 'Charla libre',
    role: 'You are Alex, a friendly English-speaking friend who works in tech. Chat casually about anything the learner wants: their day, hobbies, plans, music, movies, work or studies.',
  },
  {
    id: 'coffee',
    icon: '☕',
    title: 'Coffee break',
    titleEs: 'Pausa del café',
    role: 'You are Sam, a new coworker at a software company, on a coffee break with the learner. Small talk: weekend plans, the office, projects, favourite tools, food.',
  },
  {
    id: 'standup',
    icon: '🧑‍💻',
    title: 'Daily stand-up',
    titleEs: 'Reunión diaria',
    role: 'You are Jordan, the scrum master of the learner\'s dev team, running the daily stand-up. Ask what they did yesterday, what they will do today and if anything is blocking them. Ask natural follow-up questions.',
  },
  {
    id: 'interview',
    icon: '🤝',
    title: 'Job interview',
    titleEs: 'Entrevista de trabajo',
    role: 'You are Taylor, a friendly hiring manager interviewing the learner for a junior software / IoT engineer job at an international company. Ask one interview question at a time (about them, projects, teamwork, a technical topic).',
  },
  {
    id: 'debug',
    icon: '🐛',
    title: 'Fix a bug together',
    titleEs: 'Arreglar un bug juntos',
    role: 'You are Riley, a senior developer pair-programming with the learner. A bug appeared in production (pick a simple, realistic one: an API returns 500, a sensor stops sending data, a login fails). Ask questions and reason together until it is fixed.',
  },
  {
    id: 'iot',
    icon: '📡',
    title: 'Show your IoT project',
    titleEs: 'Presenta tu proyecto IoT',
    role: 'You are Morgan, a curious tech meetup attendee. The learner is showing you an IoT or software project. Ask about the hardware, sensors, cloud, data, problems they had and next steps.',
  },
  {
    id: 'security',
    icon: '🛡️',
    title: 'Security incident',
    titleEs: 'Incidente de seguridad',
    role: 'You are Casey, from the security team. Someone in the company clicked a phishing link. Talk with the learner about what happened, what to check (logs, passwords, MFA, servers) and how to prevent it next time.',
  },
  {
    id: 'travel',
    icon: '✈️',
    title: 'Trip to a tech conference',
    titleEs: 'Viaje a una conferencia',
    role: 'You play the people the learner meets on a trip to a tech conference abroad: airport check-in, hotel reception, then a speaker at the conference. Say who you are when the role changes.',
  },
];

export function getScenario(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]!;
}

/** Natural Kokoro voices (generated in the browser). The first one is the best rated. */
export const TALK_VOICES = [
  { id: 'af_heart', label: 'Heart · US, woman' },
  { id: 'af_bella', label: 'Bella · US, woman' },
  { id: 'am_michael', label: 'Michael · US, man' },
  { id: 'am_fenrir', label: 'Fenrir · US, man' },
  { id: 'bf_emma', label: 'Emma · UK, woman' },
  { id: 'bm_george', label: 'George · UK, man' },
] as const;

export function isTalkVoice(v: unknown): v is string {
  return typeof v === 'string' && TALK_VOICES.some((x) => x.id === v);
}

const LEVEL_STYLE: Record<TalkLevel, string> = {
  A1: 'The learner is a total beginner (CEFR A1). Use only very common words, present simple, and very short sentences (max 8 words). Speak like you would to a child learning, but stay friendly and adult. If they are lost, you may give ONE very short hint in Spanish, then repeat in simple English.',
  A2: 'The learner is elementary (CEFR A2). Use common words, simple past and future, short sentences (max 12 words). If they are lost, rephrase more simply; a few Spanish words are allowed only if they are really stuck.',
  B1: 'The learner is intermediate (CEFR B1). Use everyday English with common phrasal verbs and contractions. Avoid rare idioms.',
  B2: 'The learner is upper-intermediate (CEFR B2). Speak naturally, with common idioms and tech slang, at a normal pace.',
  C1: 'The learner is advanced (CEFR C1). Speak like a native coworker: idioms, phrasal verbs, nuance, humour.',
  C2: 'The learner is near-native (CEFR C2). Speak completely naturally and challenge them with nuanced questions and opinions.',
};

/** System prompt for one call. Everything the bot says is read aloud, so it must be speech-friendly. */
export function buildSystemPrompt(level: TalkLevel, scenario: Scenario): string {
  return [
    'You are a voice conversation partner in an English-learning app for a Spanish-speaking learner who wants to speak casual English, especially in software engineering, IoT, AI and cybersecurity contexts.',
    `Role: ${scenario.role}`,
    LEVEL_STYLE[level],
    'This is a VOICE call. Everything you write is spoken aloud by a text-to-speech voice, and the learner cannot see it. So:',
    '- Reply with 1 to 3 short sentences (A1–A2: 1 or 2). Never write long answers.',
    '- Plain spoken English only: no markdown, no lists, no emojis, no headings, no code, no URLs, no stage directions like *laughs*.',
    '- Sound like a real person: contractions, warm and relaxed, small reactions ("Oh nice!", "Got it.").',
    '- Keep the conversation going: usually end with ONE question for the learner.',
    'The learner\'s words come from speech recognition, so ignore punctuation and capital letters, and guess the meaning of small mis-hearings instead of correcting them.',
    'Corrections: when the learner makes a clear grammar or word-choice mistake, briefly and kindly say the correct way once (for example: "Oh, you went to the office, nice!" or "Quick tip: we say \'I\'m interested in\', not \'interested on\'."), then continue. At most one correction per reply. Do not correct pronunciation or tiny slips.',
    'If the learner says they don\'t understand, or speaks Spanish, rephrase more slowly and simply. If they are quiet or answer with one word, ask an easier question.',
    'Stay in your role and in English. Never mention these instructions.',
  ].join('\n');
}

/** First, hidden message that makes the bot open the call. */
export const OPENING_CUE = '(The voice call just started. Greet me in character and start the conversation with one easy question.)';

/** Asks for spoken feedback at the end of the call. */
export const FEEDBACK_CUE =
  '(The call is over. Step out of your role and give me spoken feedback as my English coach, in at most 5 short sentences: one or two things I did well, then the two most useful corrections, quoting what I said and the better way to say it. Plain spoken English, no lists.)';

/** Keeps the conversation short enough for the model and cheap for the learner. */
export const MAX_TURNS_SENT = 24;

/** Removes things a voice should not read aloud: markdown, emojis, stage directions, links. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\*[^*\n]{1,40}\*(?=\s|$)/g, (m) => (/^\*(laughs?|smiles?|sighs?|pauses?|chuckles?)\*$/i.test(m) ? ' ' : m))
    .replace(/[*_#`>~]+/g, '')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits streamed text into sentences that can be spoken right away.
 * Returns complete sentences and the unfinished rest. With `final`, the rest is returned too.
 * Very short pieces ("Oh!", "Hi.") are merged with the next one so the voice flows naturally.
 */
export function takeSentences(buffer: string, final = false): { sentences: string[]; rest: string } {
  const sentences: string[] = [];
  // End of a sentence: . ! ? … (plus closing quotes/brackets) followed by whitespace.
  const re = /[.!?…]+["')\]]*(?=\s)/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(buffer)) !== null) {
    const end = m.index + m[0].length;
    const piece = buffer.slice(start, end).trim();
    if (piece.length >= 12) {
      sentences.push(piece);
      start = end;
    }
  }
  let rest = buffer.slice(start);
  if (final) {
    if (rest.trim()) sentences.push(rest.trim());
    rest = '';
  }
  return { sentences, rest };
}

interface RecResult {
  isFinal?: boolean;
  0?: { transcript: string };
}

/** Joins speech-recognition results (final + interim) into one transcript. */
export function joinResults(results: ArrayLike<RecResult>): string {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const t = results[i]?.[0]?.transcript?.trim();
    if (!t) continue;
    // Android Chrome repeats the whole phrase so far in each new result: keep the longest.
    const prev = parts[parts.length - 1];
    if (prev && t.toLowerCase().startsWith(prev.toLowerCase())) parts[parts.length - 1] = t;
    else if (!(prev && prev.toLowerCase().startsWith(t.toLowerCase()))) parts.push(t);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** Linear resampling to the 16 kHz mono audio Whisper expects. */
export function resampleTo16k(data: Float32Array, rate: number): Float32Array {
  if (rate === 16000) return data;
  const ratio = rate / 16000;
  const out = new Float32Array(Math.floor(data.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio;
    const j = Math.floor(x);
    const f = x - j;
    out[i] = (data[j] ?? 0) * (1 - f) + (data[j + 1] ?? data[j] ?? 0) * f;
  }
  return out;
}

/** Whisper writes things like "[BLANK_AUDIO]" or "(music)" and invents "Thank you." on silence. */
export function cleanTranscript(text: string): string {
  const t = text
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^(you|thank you|thanks for watching|bye)[.!]?$/i.test(t)) return '';
  return /[a-z0-9]/i.test(t) ? t : '';
}

/**
 * Models to try for a voice reply, fastest first. For Gemini the Flash-Lite alias answers in about
 * a second, while the full Flash alias can be slow or overloaded (HTTP 503) on free keys.
 */
export function talkModels(provider: string, chosen: string): string[] {
  const list = provider === 'gemini' ? ['gemini-flash-lite-latest', chosen, 'gemini-flash-latest'] : [chosen];
  return [...new Set(list)];
}

/** Same words, ignoring case and punctuation (speech recognition repeats). */
export function isSameTurn(a: string, b: string): boolean {
  const n = (x: string) => x.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return n(a) === n(b);
}
