import type { DiffToken } from './logic';

const TITLE: Record<DiffToken['status'], string> = {
  ok: 'Right',
  close: 'Almost: small spelling mistake',
  wrong: 'Wrong word',
  missing: 'You missed this word',
  extra: 'This word is not in the sentence',
};

/** Shows the sentence word by word: green = right, yellow = small typo, red = wrong, grey = missing / extra. */
export function DiffView({ diff }: { diff: DiffToken[] }) {
  return (
    <p className="dict-diff" aria-label="Word by word correction">
      {diff.map((d, i) => (
        <span key={i} className={`dict-tok dict-tok--${d.status}`} title={TITLE[d.status]}>
          {d.status === 'extra' ? (
            <s>{d.typed}</s>
          ) : (
            <>
              {d.expected}
              {(d.status === 'close' || d.status === 'wrong') && <small className="dict-tok__typed">{d.typed}</small>}
            </>
          )}
        </span>
      ))}
    </p>
  );
}

export function DiffLegend() {
  return (
    <p className="dict-legend muted">
      <span className="dict-tok dict-tok--ok">right</span> <span className="dict-tok dict-tok--close">small typo</span>{' '}
      <span className="dict-tok dict-tok--wrong">wrong</span> <span className="dict-tok dict-tok--missing">missed</span>{' '}
      <span className="dict-tok dict-tok--extra">
        <s>extra</s>
      </span>
    </p>
  );
}
