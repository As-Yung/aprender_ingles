import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { myItems, RewardError, type PvpSticker } from './api';
import { ITEM_BY_ID, STICKERS } from './catalog';
import { Sticker } from './Sticker';
import './rewards.css';

/**
 * Sticker tray for any PvP match + pop-ups of the stickers both players send.
 * Usage: <StickerBar client={client} matchId={id} me={userId} send={(s) => rpcThatSendsIt(s)} />
 * `send` must call a server function that checks the caller plays that match
 * (e.g. duel_send_sticker, or the PvP song/scene one), which then calls pvp_sticker_post().
 */
export function StickerBar({
  client,
  matchId,
  me,
  send,
  disabled = false,
}: {
  client: SupabaseClient;
  matchId: string;
  me: string;
  send: (stickerId: string) => Promise<PvpSticker | unknown>;
  disabled?: boolean;
}) {
  const [mine, setMine] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [pops, setPops] = useState<{ id: number; sticker: string; mine: boolean }[]>([]);
  const [error, setError] = useState('');
  const seen = useRef(new Set<number>());

  const pop = useCallback(
    (s: Pick<PvpSticker, 'id' | 'sticker' | 'sender'>) => {
      if (seen.current.has(s.id) || !ITEM_BY_ID[s.sticker]) return;
      seen.current.add(s.id);
      setPops((p) => [...p.slice(-3), { id: s.id, sticker: s.sticker, mine: s.sender === me }]);
      window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== s.id)), 3200);
    },
    [me],
  );

  useEffect(() => {
    void myItems(client)
      .then((items) => setMine(STICKERS.filter((s) => items.includes(s.id)).map((s) => s.id)))
      .catch(() => setMine([]));
  }, [client]);

  useEffect(() => {
    const ch = client
      .channel(`pvp-stickers-${matchId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pvp_stickers', filter: `match_id=eq.${matchId}` }, (p) =>
        pop(p.new as PvpSticker),
      )
      .subscribe();
    return () => void client.removeChannel(ch);
  }, [client, matchId, pop]);

  async function choose(id: string) {
    setError('');
    setOpen(false);
    try {
      const row = (await send(id)) as PvpSticker | null;
      if (row && typeof row === 'object' && 'id' in row) pop(row);
    } catch (e) {
      setError(e instanceof RewardError ? e.message : e instanceof Error ? e.message : 'Could not send the sticker.');
      window.setTimeout(() => setError(''), 2500);
    }
  }

  return (
    <div className="rw-stickerbar">
      <div className="rw-pops" aria-live="polite">
        {pops.map((p) => (
          <div key={p.id} className={`rw-pop ${p.mine ? 'rw-pop--mine' : 'rw-pop--rival'}`}>
            <Sticker id={p.sticker} size={96} />
            <small>{p.mine ? 'You' : 'Rival'}</small>
          </div>
        ))}
      </div>
      <button type="button" className="rw-stickerbar__toggle" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)}>
        😀 Stickers
      </button>
      {error && <span className="rw-stickerbar__error">{error}</span>}
      {open && (
        <div className="rw-stickerbar__tray" role="menu" aria-label="Send a sticker">
          {mine === null && <span className="muted">Loading…</span>}
          {mine?.map((id) => (
            <button key={id} type="button" role="menuitem" className="rw-stickerbar__item" onClick={() => void choose(id)} title={ITEM_BY_ID[id]?.name}>
              <Sticker id={id} size={56} />
            </button>
          ))}
          <Link className="rw-stickerbar__more" to="/premios">
            Get more ➜
          </Link>
        </div>
      )}
    </div>
  );
}
