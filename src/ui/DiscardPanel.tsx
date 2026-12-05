import { useEffect, useRef, useState } from 'react';
import { sfx } from './sound';
import type { Card as CardT } from '../engine/cards';
import type { TableView } from '../engine/view';
import { bestDiscard } from '../variant/crazy-pineapple';
import { VARIANT } from '../variant';
import { Card, cardText } from './Card';
import { recordDiscardReview } from './discardReview';

export const DISCARD_SECONDS = 20;

/** Pick the hole card to throw away: click it (or press 1-3). Timing out throws away the weakest. */
export function DiscardPanel({ view, onChoose, fourColor }: { view: TableView; onChoose: (id: string) => void; fourColor: boolean }) {
  const d = view.decision!;
  const me = view.players.find((p) => p.id === view.viewerId);
  const hole = (me?.hole ?? []).filter((c): c is CardT => c !== null);
  const [left, setLeft] = useState(DISCARD_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [hint, setHint] = useState<{ index: number; equities: number[] } | null>(null);
  const done = useRef(false);

  useEffect(() => {
    done.current = false;
    setPicked(null);
    setHint(null);
    setLeft(DISCARD_SECONDS);
    if (!d.mustChoose) return;
    const t0 = Date.now();
    let lastTick = 99;
    const iv = setInterval(() => {
      const rem = Math.max(0, DISCARD_SECONDS - (Date.now() - t0) / 1000);
      setLeft(rem);
      const sec = Math.ceil(rem);
      if (rem > 0 && sec <= 5 && sec < lastTick) { lastTick = sec; sfx.tick(); }
      if (rem <= 0 && !done.current && hole.length === 3) {
        done.current = true;
        const opp = Math.max(1, view.players.filter((p) => p.id !== me?.id && !p.folded).length);
        const rv = bestDiscard(hole, view.board, opp, 300, Math.random, VARIANT.rules);
        recordDiscardReview(view.handNumber, view.viewerId!, { chosen: rv.index, best: rv.index, equities: rv.equities, card: cardText(hole[rv.index]) });
        onChoose(`d${rv.index}`);
      }
    }, 200);
    return () => clearInterval(iv);
  }, [d.mustChoose, view.handNumber, view.viewerId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showHint = () => {
    const opp = Math.max(1, view.players.filter((p) => p.id !== me?.id && !p.folded).length);
    setHint(bestDiscard(hole, view.board, opp, 400, Math.random, VARIANT.rules));
  };

  const choose = (k: number) => {
    if (!d.mustChoose || done.current) return;
    done.current = true;
    setPicked(k);
    if (hole.length === 3 && view.viewerId) {
      const opp = Math.max(1, view.players.filter((p) => p.id !== me?.id && !p.folded).length);
      const rv = bestDiscard(hole, view.board, opp, 300, Math.random, VARIANT.rules);
      recordDiscardReview(view.handNumber, view.viewerId, { chosen: k, best: rv.index, equities: rv.equities, card: cardText(hole[k]) });
    }
    setTimeout(() => onChoose(`d${k}`), 280);
  };

  useEffect(() => {
    if (!d.mustChoose) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.modal-back, .pass-screen')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= hole.length) choose(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`decision-panel ${d.mustChoose && left < 6 ? 'urgent' : ''}`}>
      <div className="dp-head">
        <span className="dp-title">{d.title}</span>
        <span className="dp-secret">After the flop</span>
      </div>
      {d.mustChoose ? (
        <>
          <p className="dp-prompt">Tap the card you want to throw away. The other two stay.</p>
          <div className="dp-timer"><i style={{ width: `${(left / DISCARD_SECONDS) * 100}%` }} /><span>{Math.ceil(left)}s</span></div>
          <div className="discard-row">
            {hole.map((c, k) => (
              <button key={`${c}`} className={`discard-card ${picked === k ? 'gone' : picked !== null ? 'kept' : ''} ${hint?.index === k && picked === null ? 'hinted' : ''}`} onClick={() => choose(k)}>
                <Card card={c} size="lg" fourColor={fourColor} />
                <span className="discard-tag">{hint?.index === k && picked === null ? 'Suggested' : 'Discard'} <kbd>{k + 1}</kbd></span>
              </button>
            ))}
          </div>
          {picked === null && (
            <div className="dp-hint">
              {hint ? (
                <span>Coach: keep the pair that wins most often. Throwing card {hint.index + 1} leaves you about {Math.round(hint.equities[hint.index] * 100)}% against the field{hint.equities.length > 1 ? `, versus ${Math.round(Math.min(...hint.equities) * 100)}% for the worst discard` : ''}.</span>
              ) : (
                <button className="icon-btn" onClick={showHint}>Hint</button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="dp-wait">
          You discarded. Waiting for {d.ids.filter((id) => !d.locked.includes(id)).map((id) => view.players.find((p) => p.id === id)?.name ?? id).join(', ') || 'the flop betting'}…
        </div>
      )}
    </div>
  );
}
