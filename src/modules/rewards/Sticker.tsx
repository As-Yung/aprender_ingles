import { useId } from 'react';
import { ITEM_BY_ID, type BotAcc, type BotEyes, type BotMouth, type StickerArt } from './catalog';

/** Original sticker art drawn in SVG: a die-cut badge with "Bitsy" the robot, an emoji or a code tag. */
export function Sticker({ id, size = 72, locked = false, className = '' }: { id: string; size?: number; locked?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const item = ITEM_BY_ID[id];
  const art = item?.art;
  if (!item || !art) return null;
  const g = `g${uid}`;
  return (
    <svg
      className={`rw-sticker rw-sticker--${item.rarity} ${locked ? 'rw-sticker--locked' : ''} ${className}`}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={locked ? `Locked sticker` : `Sticker: ${item.name}`}
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={art.bg[0]} />
          <stop offset="1" stopColor={art.bg[1]} />
        </linearGradient>
      </defs>
      {/* Die-cut white border + shadow */}
      <path d={BLOB} fill="rgba(0,0,0,.25)" transform="translate(2 4)" />
      <path d={BLOB} fill="#fff" />
      <path d={BLOB} fill={`url(#${g})`} transform="translate(60 58) scale(.88) translate(-60 -58)" />
      {art.bot ? <Bot {...art.bot} /> : art.emoji ? <Emoji emoji={art.emoji} /> : <Code text={art.code ?? '?'} />}
      <Caption text={art.caption} />
      {item.rarity === 'legendary' && <Sparkles />}
    </svg>
  );
}

const BLOB =
  'M60 6c16 0 26 5 36 14s16 22 16 38-5 29-15 39-22 15-37 15-28-5-38-15S7 73 7 58s5-28 15-38S44 6 60 6z';

function Caption({ text }: { text: StickerArt['caption'] }) {
  const fs = text.length > 13 ? 9.5 : text.length > 9 ? 11 : 13;
  return (
    <g>
      <rect x="14" y="86" width="92" height="20" rx="10" fill="#fff" stroke="#0f172a" strokeWidth="2.5" />
      <text x="60" y="100" textAnchor="middle" fontSize={fs} fontWeight="800" fill="#0f172a" fontFamily="system-ui, sans-serif">
        {text}
      </text>
    </g>
  );
}

function Emoji({ emoji }: { emoji: string }) {
  return (
    <text x="60" y="66" textAnchor="middle" fontSize="46" dominantBaseline="middle">
      {emoji}
    </text>
  );
}

function Code({ text }: { text: string }) {
  return (
    <g>
      <rect x="26" y="30" width="68" height="44" rx="8" fill="#0b1220" stroke="#fff" strokeWidth="3" />
      <text x="60" y="58" textAnchor="middle" fontSize={text.length > 2 ? 22 : 26} fontWeight="800" fill="#4ade80" fontFamily="ui-monospace, monospace">
        {text}
      </text>
    </g>
  );
}

/** Bitsy, the app's original robot mascot. */
function Bot({ eyes, mouth, acc, color = '#e2e8f0' }: { eyes: BotEyes; mouth: BotMouth; acc?: BotAcc; color?: string }) {
  return (
    <g stroke="#0f172a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {/* antenna */}
      <line x1="60" y1="22" x2="60" y2="30" />
      <circle cx="60" cy="19" r="4" fill="#f43f5e" />
      {/* ears */}
      <rect x="27" y="45" width="8" height="16" rx="3" fill="#94a3b8" />
      <rect x="85" y="45" width="8" height="16" rx="3" fill="#94a3b8" />
      {/* head */}
      <rect x="34" y="30" width="52" height="46" rx="14" fill={color} />
      <rect x="40" y="37" width="40" height="32" rx="9" fill="#1e293b" />
      <Eyes kind={eyes} />
      <Mouth kind={mouth} />
      {acc && <Acc kind={acc} />}
    </g>
  );
}

function Eyes({ kind }: { kind: BotEyes }) {
  const c = '#5eead4';
  switch (kind) {
    case 'happy':
      return (
        <g stroke={c} fill="none">
          <path d="M46 51q4-5 8 0" />
          <path d="M66 51q4-5 8 0" />
        </g>
      );
    case 'star':
      return (
        <g fill="#fde047" stroke="none">
          <path d="M50 44l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" />
          <path d="M70 44l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" />
        </g>
      );
    case 'x':
      return (
        <g stroke="#fca5a5">
          <path d="M47 46l6 6M53 46l-6 6" />
          <path d="M67 46l6 6M73 46l-6 6" />
        </g>
      );
    case 'wink':
      return (
        <g>
          <circle cx="50" cy="49" r="3.5" fill={c} stroke="none" />
          <path d="M66 50h8" stroke={c} />
        </g>
      );
    case 'spiral':
      return (
        <g stroke="#f0abfc" fill="none" strokeWidth="2">
          <path d="M50 49m-1 0a1 1 0 1 1 2 0a3 3 0 1 1-5-1a5 5 0 1 1 8 4" />
          <path d="M70 49m-1 0a1 1 0 1 1 2 0a3 3 0 1 1-5-1a5 5 0 1 1 8 4" />
        </g>
      );
    default:
      return (
        <g fill={c} stroke="none">
          <circle cx="50" cy="49" r="3.5" />
          <circle cx="70" cy="49" r="3.5" />
        </g>
      );
  }
}

function Mouth({ kind }: { kind: BotMouth }) {
  const c = '#5eead4';
  switch (kind) {
    case 'grin':
      return <path d="M49 59h22q-2 7-11 7t-11-7z" fill={c} stroke={c} strokeWidth="1.5" />;
    case 'o':
      return <circle cx="60" cy="62" r="3.5" fill="none" stroke={c} strokeWidth="2.5" />;
    case 'open':
      return <path d="M50 58q10 12 20 0z" fill="#f43f5e" stroke={c} strokeWidth="2" />;
    default:
      return <path d="M51 60q9 6 18 0" fill="none" stroke={c} strokeWidth="2.5" />;
  }
}

function Acc({ kind }: { kind: BotAcc }) {
  switch (kind) {
    case 'wave':
      return (
        <g>
          <path d="M93 58q5-4 6-12" fill="none" />
          <circle cx="99" cy="40" r="6" fill="#e2e8f0" />
          <path d="M103 29q3 3 2 7M95 28q-2 2-1 5" fill="none" strokeWidth="2" />
        </g>
      );
    case 'sweat':
      return <path d="M88 30q5 7 0 10q-5-3 0-10z" fill="#7dd3fc" strokeWidth="2" />;
    case 'tears':
      return (
        <g fill="#7dd3fc" strokeWidth="2">
          <path d="M40 56q-6 6-2 10q5-2 2-10z" />
          <path d="M80 56q6 6 2 10q-5-2-2-10z" />
        </g>
      );
    case 'boom':
      return (
        <g stroke="#fde047" strokeWidth="3">
          <path d="M30 26l-8-8M90 26l8-8M60 12V4M24 40h-9M96 40h9" />
        </g>
      );
    case 'crown':
      return <path d="M42 30l4-14 8 8 6-11 6 11 8-8 4 14z" fill="#facc15" />;
    case 'sparkles':
      return (
        <g fill="#fff" stroke="none">
          <path d="M22 28l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <path d="M98 22l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
        </g>
      );
  }
}

function Sparkles() {
  return (
    <g className="rw-sparkles" fill="#fff" aria-hidden="true">
      <path d="M100 70l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
      <path d="M18 64l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" />
    </g>
  );
}
