import { useMemo } from 'react';
import type { SectionProps } from '../types';
import { PronunciationDrill } from './PronunciationDrill';
import { topicPhrases } from './phrases';

export default function PronunciationSection({ level, topic, onComplete }: SectionProps) {
  const phrases = useMemo(() => topicPhrases(topic), [topic]);
  return <PronunciationDrill phrases={phrases} level={level.id} onFinish={(s) => onComplete(s.score)} />;
}
