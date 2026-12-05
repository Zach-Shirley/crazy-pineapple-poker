import type { Snapshot } from '../host/table';
import { chips } from './format';
import type { HandRecord } from './stats';
import { discardMarker, summarizeDiscards, type DiscardReview } from './discardMath';

function signed(n: number) {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${chips(Math.abs(n))}`;
}

export function StatsPanel({ snap, history }: { snap: Snapshot; history: HandRecord[] }) {
  const humans = snap.players.filter((p) => p.isHuman);
  const hero = humans.length === 1 ? humans[0] : null;
  if (history.length === 0) return <div className="muted">Stats and hand history appear after the first hand finishes.</div>;
  const ids = hero ? [hero.id] : humans.map((p) => p.id);
  const label = (id: string) => (hero ? 'You' : snap.players.find((p) => p.id === id)?.name ?? id);
  return (
    <div className="stats">
      {ids.map((id) => {
        const played = history.length;
        const wins = history.filter((h) => h.won[id]).length;
        const net = history.reduce((a, h) => a + (h.net[id] ?? 0), 0);
        const biggest = history.reduce((a, h) => Math.max(a, h.won[id]?.amount ?? 0), 0);
        const folds = history.filter((h) => h.folded.includes(id)).length;
        let streak = 0;
        for (let i = history.length - 1; i >= 0 && history[i].won[id]; i--) streak++;
        const reviews = history.map((h) => h.discards?.[id]).filter((r): r is DiscardReview => !!r);
        const ds = summarizeDiscards(reviews);
        return (
          <div key={id} className="stat-block">
            <h3>{label(id)}</h3>
            <div className="stats-grid">
              <div><b>{played}</b><span>Hands</span></div>
              <div><b>{wins}</b><span>Won</span></div>
              <div><b>{Math.round((wins / played) * 100)}%</b><span>Win rate</span></div>
              <div><b className={net >= 0 ? 'pos' : 'neg'}>{signed(net)}</b><span>Net chips</span></div>
              <div><b>{biggest ? chips(biggest) : '-'}</b><span>Biggest pot</span></div>
              <div><b>{Math.round((folds / played) * 100)}%</b><span>Folded</span></div>
              {streak > 1 && <div><b>{streak}</b><span>Win streak</span></div>}
            </div>
            {ds.count > 0 && (
              <div className="discard-acc">
                <h4>Discard accuracy</h4>
                <div className="stats-grid">
                  <div><b>{ds.matched}/{ds.count}</b><span>Matched best</span></div>
                  <div><b>{Math.round((ds.matched / ds.count) * 100)}%</b><span>Accuracy</span></div>
                  <div><b>{ds.avgLost.toFixed(1)}</b><span>Avg points lost</span></div>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <h3>Hand history</h3>
      <div className="hist">
        {[...history].reverse().map((h) => {
          const id = ids[0];
          const w = h.won[id];
          const result = w ? (w.description ? `won with ${w.description}` : 'won the pot') : h.folded.includes(id) ? 'folded' : 'lost';
          return (
            <div key={h.hand} className="hist-row">
              <span className="hist-n">#{h.hand}</span>
              <span className="hist-r">{result}{h.discards?.[id] && <small className="hist-d"> · {discardMarker(h.discards[id])}</small>}</span>
              <b className={(h.net[id] ?? 0) >= 0 ? 'pos' : 'neg'}>{signed(h.net[id] ?? 0)}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}
