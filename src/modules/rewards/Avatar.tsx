import { ITEM_BY_ID } from './catalog';

/** Avatar (first letter of the username) with the player's equipped frame. */
export function FramedAvatar({ name, frame, size = 30, className = '' }: { name: string; frame?: string | null; size?: number; className?: string }) {
  const f = frame && ITEM_BY_ID[frame]?.kind === 'frame' ? frame : null;
  return (
    <span
      className={`avatar rw-avatar ${f ? `rw-frame rw-${f}` : ''} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase() || '?'}
    </span>
  );
}

export function titleName(id: string | null | undefined): string {
  return id ? (ITEM_BY_ID[id]?.name ?? '') : '';
}
