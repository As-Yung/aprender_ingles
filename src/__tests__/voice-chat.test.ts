import { describe, expect, it } from 'vitest';
import {
  buildSystemPrompt,
  isSameTurn,
  talkModels,
  cleanTranscript,
  resampleTo16k,
  cleanForSpeech,
  getScenario,
  isTalkVoice,
  joinResults,
  SCENARIOS,
  TALK_LEVELS,
  takeSentences,
} from '../modules/voice-chat/talk';

describe('voice chat: sentence streaming', () => {
  it('keeps an unfinished sentence for later', () => {
    expect(takeSentences('Hello there, how are')).toEqual({ sentences: [], rest: 'Hello there, how are' });
  });

  it('waits for a space after the punctuation (the number may continue: 3.5)', () => {
    expect(takeSentences('It costs about 3.').sentences).toEqual([]);
    expect(takeSentences('That sounds really great. So wh').sentences).toEqual(['That sounds really great.']);
  });

  it('merges very short pieces with the next sentence', () => {
    const r = takeSentences('Oh nice! What did you build last week? I');
    expect(r.sentences).toEqual(['Oh nice! What did you build last week?']);
    expect(r.rest.trim()).toBe('I');
  });

  it('flushes everything at the end', () => {
    expect(takeSentences('Cool. And then', true)).toEqual({ sentences: ['Cool. And then'], rest: '' });
    expect(takeSentences('Tell me more about it?', true).sentences).toEqual(['Tell me more about it?']);
  });

  it('streams chunk by chunk without losing text', () => {
    const text = "Hey! I'm Alex. How was your day? Did you finish the API you were working on?";
    let buf = '';
    const out: string[] = [];
    for (const ch of text.match(/.{1,5}/g)!) {
      buf += ch;
      const r = takeSentences(buf);
      out.push(...r.sentences);
      buf = r.rest;
    }
    out.push(...takeSentences(buf, true).sentences);
    expect(out.join(' ').replace(/\s+/g, ' ')).toBe(text);
  });
});

describe('voice chat: speech cleanup', () => {
  it('removes markdown, emojis, links and stage directions', () => {
    expect(cleanForSpeech('**Great** job! 🎉 *laughs* See https://x.dev now.')).toBe('Great job! See now.');
    expect(cleanForSpeech('- first point\n- second')).toBe('first point second');
  });
});

describe('voice chat: recognition results', () => {
  it('joins final and interim results', () => {
    expect(joinResults([{ 0: { transcript: 'I work ' } }, { 0: { transcript: ' with sensors' } }])).toBe('I work with sensors');
  });
  it('does not repeat Android cumulative results', () => {
    expect(joinResults([{ 0: { transcript: 'I work' } }, { 0: { transcript: 'I work with sensors' } }])).toBe('I work with sensors');
  });
});

describe('voice chat: prompt and options', () => {
  it('has unique scenarios and a safe fallback', () => {
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
    expect(getScenario('nope').id).toBe(SCENARIOS[0]!.id);
  });
  it('asks for short, speech-friendly replies at every level', () => {
    for (const l of TALK_LEVELS) {
      const p = buildSystemPrompt(l, getScenario('standup'));
      expect(p).toContain(`(CEFR ${l})`);
      expect(p).toContain('no markdown');
      expect(p).toContain('scrum master');
    }
  });
  it('accepts only known voices', () => {
    expect(isTalkVoice('af_heart')).toBe(true);
    expect(isTalkVoice('evil')).toBe(false);
  });
});

describe('voice chat: whisper helpers', () => {
  it('resamples 48 kHz to 16 kHz', () => {
    const a = new Float32Array(48000).map((_, i) => i);
    const r = resampleTo16k(a, 48000);
    expect(r.length).toBe(16000);
    expect(r[1]).toBe(3);
    expect(resampleTo16k(a, 16000)).toBe(a);
  });
  it('drops whisper noise tags and silence hallucinations', () => {
    expect(cleanTranscript(' [BLANK_AUDIO] ')).toBe('');
    expect(cleanTranscript(' Thank you.')).toBe('');
    expect(cleanTranscript(' (coughs) I fixed the MQTT broker.')).toBe('I fixed the MQTT broker.');
  });
});

describe('voice chat: reliability', () => {
  it('tries the fast Gemini model first, then the chosen one', () => {
    expect(talkModels('gemini', 'gemini-pro-latest')).toEqual(['gemini-flash-lite-latest', 'gemini-pro-latest', 'gemini-flash-latest']);
    expect(talkModels('gemini', 'gemini-flash-lite-latest')).toEqual(['gemini-flash-lite-latest', 'gemini-flash-latest']);
    expect(talkModels('claude', 'claude-haiku-5-5')).toEqual(['claude-haiku-5-5']);
  });
  it('spots a repeated phrase', () => {
    expect(isSameTurn('Hello how are you', 'hello, how are you?')).toBe(true);
    expect(isSameTurn('hello', 'hello how are you')).toBe(false);
  });
});
