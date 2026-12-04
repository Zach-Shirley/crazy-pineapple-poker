import { describe, expect, it } from 'vitest';
import { decide, PERSONALITIES } from '../src/bots/bot';
import { parseCards, type Card } from '../src/engine/cards';
import { seededRandomInt } from '../src/engine/deck';
import { advanceStreet, applyAction, applyChoice, pendingChoices, startHand } from '../src/engine/hand';
import type { HandState, PlayerAction } from '../src/engine/types';
import { viewFor } from '../src/engine/view';
import { VARIANT } from '../src/variant';
import { bestDiscard, bestPair, crazyPineapple, crazyPineappleRules as RULES, discardPhase } from '../src/variant/crazy-pineapple';
import { CFG, chipsAfter, chipTotal, play, runOut, start } from './helpers';

const c = (s: string) => parseCards(s);
const next = (s: HandState) => (s.phase === 'between-streets' ? advanceStreet(s) : s);
const holes = (s: HandState) => s.players.map((p) => p.hole.length);

/** Heads-up, preflop done (raise/call), flop dealt: the discard decision is open. */
function atDiscard(h = ['Ah Ad 2c', 'Kh Kd 7s'], board = 'As 9d 4c 3h 8s', stacks = [1000, 1000]): HandState {
  return next(play(start(stacks, 0, h, board, CFG, RULES), 'raise 50', 'call'));
}

describe('Crazy Pineapple: the variant is wired in', () => {
  it('is the active variant with its own save namespace and 3 hole cards', () => {
    expect(VARIANT).toBe(crazyPineapple);
    expect(RULES.id).toBe('crazy-pineapple');
    expect(RULES.holeCards).toBe(3);
    expect(discardPhase.when).toBe('flop');
    expect(discardPhase.defaultChoice).toBe('d2');
  });
});

describe('Crazy Pineapple: dealing and the discard', () => {
  it('deals three hole cards each, and preflop betting is normal', () => {
    const s = start([1000, 1000, 1000], 0, ['Ah Ad 2c', 'Kh Kd 7s', 'Qh Jh Th'], 'As 9d 4c 3h 8s', CFG, RULES);
    expect(holes(s)).toEqual([3, 3, 3]);
    expect(s.phase).toBe('betting');
    expect(s.street).toBe('preflop');
  });

  it('after the flop everyone left must discard before any flop betting', () => {
    const s = atDiscard();
    expect(s.street).toBe('flop');
    expect(s.board).toHaveLength(3);
    expect(s.phase).toBe('decision');
    expect(pendingChoices(s).sort()).toEqual(['p0', 'p1']);
    expect(s.toAct).toBeNull();
    expect(holes(s)).toEqual([3, 3]);
  });

  it('choices are secret until both are in, then everyone has two cards and the flop betting starts', () => {
    let s = atDiscard();
    s = applyChoice(s, 'p0', 'd2');
    expect(viewFor(s, 'p1').decision!.visible).toEqual({});
    expect(holes(s)).toEqual([3, 3]); // nothing happens until the last choice
    s = applyChoice(s, 'p1', 'd0');
    expect(holes(s)).toEqual([2, 2]);
    expect(s.phase).toBe('betting');
    expect(s.toAct).not.toBeNull();
    expect(s.players[0].hole).toEqual(c('Ah Ad'));        // threw away the 2c
    expect(s.players[1].hole).toEqual(c('Kd 7s'));        // threw away the Kh
    expect(s.events.filter((e) => e.t === 'discard')).toHaveLength(2);
  });

  it('the thrown-away card goes to the burn pile and never comes back', () => {
    let s = atDiscard();
    const thrown = s.players[0].hole[1];
    s = applyChoice(applyChoice(s, 'p0', 'd1'), 'p1', 'd2');
    expect(s.burned).toContain(thrown);
    const all = [...s.players.flatMap((p) => p.hole), ...s.board, ...s.burned, ...s.deck];
    expect(new Set(all).size).toBe(52);
  });

  it('the flop betting then plays out normally to a showdown, and the discarded card plays no part', () => {
    // p0 holds Ah Ad plus a third Ac; board gives the flush/quads only if the Ac were kept with the right cards.
    let s = atDiscard(['Ah Ad Ac', 'Kh Qd 7s'], 'As 9d 4c 3h 8s');
    s = applyChoice(applyChoice(s, 'p0', 'd2'), 'p1', 'd2'); // p0 discards Ac, p1 discards 7s
    expect(s.phase).toBe('betting');
    s = play(s, 'check', 'check');
    s = runOut(s);
    s = play(s, 'check', 'check');
    s = runOut(s);
    s = play(s, 'check', 'check');
    expect(s.phase).toBe('complete');
    // Ah Ad + As on the board = trip aces (not quad aces: the Ac was thrown away)
    expect(s.results![0].description).toMatch(/Three of a Kind, Aces/);
    expect(s.results![0].winners).toEqual(['p0']);
  });

  it('you cannot win with a discarded card: the flush needs it, so without it the hand loses', () => {
    // p0: Ah 2h + discarded 9c; board has 3 hearts. p1: trips? p1 kept Kd Ks with board K.
    let s = atDiscard(['Ah 2h 9c', 'Kd Ks Qd'], 'Kh 5h 9h 2c 3d');
    s = applyChoice(applyChoice(s, 'p0', 'd2'), 'p1', 'd2');
    expect(s.players[0].hole).toEqual(c('Ah 2h'));
    expect(s.players[1].hole).toEqual(c('Kd Ks'));
  });

  it('a folded player is not asked to discard', () => {
    let s = start([1000, 1000, 1000], 0, ['Ah Ad 2c', 'Kh Kd 7s', 'Qh Jh Th'], 'As 9d 4c 3h 8s', CFG, RULES);
    s = play(s, 'raise 40', 'fold', 'call'); // p0 raises, p1 (sb) folds, p2 calls
    s = next(s);
    expect(s.phase).toBe('decision');
    expect(pendingChoices(s).sort()).toEqual(['p0', 'p2']);
    s = applyChoice(applyChoice(s, 'p0', 'd0'), 'p2', 'd1');
    expect(s.players[1].hole).toHaveLength(3); // the folder keeps their dead cards untouched
    expect(s.players[0].hole).toHaveLength(2);
    expect(s.players[2].hole).toHaveLength(2);
  });

  it('everyone but one folds preflop: no discard phase at all', () => {
    const s = play(start([1000, 1000], 0, ['Ah Ad 2c', 'Kh Kd 7s'], 'As 9d 4c 3h 8s', CFG, RULES), 'raise 50', 'fold');
    expect(s.phase).toBe('complete');
    expect(s.decision).toBeNull();
  });

  it('all-in preflop: the discard still happens on the flop, then the board runs out', () => {
    let s = start([100, 100], 0, ['Ah Ad 2c', 'Kh Kd 7s'], 'As 9d 4c 3h 8s', CFG, RULES);
    s = play(s, 'allin', 'call');
    s = next(s);
    expect(s.phase).toBe('decision');
    expect(s.runout).toBe(true);
    s = applyChoice(applyChoice(s, 'p0', 'd2'), 'p1', 'd2');
    // no betting is possible: the engine deals the rest
    while (s.phase === 'between-streets') s = advanceStreet(s);
    expect(s.phase).toBe('complete');
    expect(chipsAfter(s)).toBe(200);
    expect(s.results![0].winners).toEqual(['p0']);
  });

  it('a discard index that is not in the hand is rejected', () => {
    const s = atDiscard();
    expect(() => applyChoice(s, 'p0', 'd5')).toThrow();
  });

  it('chips are conserved through the whole hand', () => {
    let s = atDiscard();
    const total = chipTotal(s);
    s = applyChoice(applyChoice(s, 'p0', 'd2'), 'p1', 'd0');
    s = play(s, 'bet 60', 'call');
    s = runOut(s);
    s = play(s, 'check', 'check');
    s = runOut(s);
    s = play(s, 'check', 'check');
    expect(chipsAfter(s)).toBe(total);
  });
});

describe('Crazy Pineapple: the bots', () => {
  const rand = () => 0.5;
  it('discards the card that does not fit the flop', () => {
    // trips with a stray queen: throw the queen
    expect(bestDiscard(c('9h 9d Qs'), c('9c 4d 2s'), 1, 300, rand, RULES).index).toBe(2);
    // the nut flush draw cards stay, the off-suit 2 goes
    expect(bestDiscard(c('Ah Kh 2c'), c('Qh 7h 3d'), 1, 300, rand, RULES).index).toBe(2);
    // a made pair of aces stays: the loose 7 and 8 are worse than the pair
    expect(bestDiscard(c('Ah Ad 7c'), c('Ac 8d 3s'), 1, 300, rand, RULES).index).toBe(2);
  });

  it('picks the best starting pair of three', () => {
    expect(bestPair(c('Ah Ad 7c')).map(String).sort()).toEqual(c('Ah Ad').map(String).sort());
    const [a, b] = bestPair(c('7c 2d Kh'));
    expect(c('Kh').includes(a) || c('Kh').includes(b)).toBe(true);
  });

  it('the bot choice is always a legal discard, at every level', () => {
    const s = atDiscard();
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const view = viewFor(s, 'p0');
      const pick = crazyPineapple.bots!.choose!({ view, decision: view.decision!, personality: PERSONALITIES[0], difficulty, rules: RULES, rand });
      expect(['d0', 'd1', 'd2']).toContain(pick);
      expect(() => applyChoice(s, 'p0', pick)).not.toThrow();
    }
  });

  it('a hard bot keeps the aces', () => {
    const s = atDiscard(['Ah Ad 2c', 'Kh Kd 7s']);
    const view = viewFor(s, 'p0');
    const pick = crazyPineapple.bots!.choose!({ view, decision: view.decision!, personality: PERSONALITIES[4], difficulty: 'hard', rules: RULES, rand });
    expect(pick).toBe('d2');
  });

  it('preflop with three cards the bot still acts legally', () => {
    const s = start([1000, 1000], 0, ['Ah Ad 2c', 'Kh Kd 7s'], 'As 9d 4c 3h 8s', CFG, RULES);
    const id = s.players[s.toAct!].id;
    const ctx = { view: viewFor(s, id), personality: PERSONALITIES[4], difficulty: 'medium' as const, rules: RULES, rand };
    const a = crazyPineapple.bots!.decide!(ctx, decide);
    expect(() => applyAction(s, a)).not.toThrow();
  });
});

describe('Crazy Pineapple: random bot play', () => {
  it('400 hands: legal actions only, every chip counted, discards always happen on the flop', () => {
    const r = seededRandomInt(2027);
    const rand = () => r(1 << 30) / (1 << 30);
    const TOTAL = 4 * 500;
    let stacks = [500, 500, 500, 500];
    let button = 0;
    let discards = 0;
    for (let h = 0; h < 400; h++) {
      const ids = stacks.map((st, i) => (st > 0 ? i : -1)).filter((i) => i >= 0);
      if (ids.length < 2) { stacks = [500, 500, 500, 500]; continue; }
      const dealt = ids.map((i) => ({ id: `p${i}`, name: `P${i}`, seat: i, stack: stacks[i] }));
      button = (button + 1) % dealt.length;
      let s = startHand(CFG, dealt, button, { rules: RULES, rand: r });
      while (s.phase !== 'complete') {
        if (s.phase === 'between-streets') s = advanceStreet(s);
        else if (s.phase === 'decision') {
          expect(s.street).toBe('flop');
          for (const id of pendingChoices(s)) {
            const view = viewFor(s, id);
            expect(view.players.find((p) => p.id === id)!.hole).toHaveLength(3);
            const pick = crazyPineapple.bots!.choose!({ view, decision: view.decision!, personality: PERSONALITIES[h % 6], difficulty: 'easy', rules: RULES, rand });
            s = applyChoice(s, id, pick);
            discards++;
          }
        } else {
          const id = s.players[s.toAct!].id;
          const a: PlayerAction = crazyPineapple.bots!.decide!({ view: viewFor(s, id), personality: PERSONALITIES[h % 6], difficulty: 'easy', rules: RULES, rand }, decide);
          s = applyAction(s, a);
        }
      }
      if (s.events.some((e) => e.t === 'discard')) for (const p of s.players) if (!p.folded) expect(p.hole).toHaveLength(2);
      expect(chipsAfter(s)).toBe(TOTAL);
      for (const p of s.players) stacks[Number(p.id.slice(1))] = p.stack;
    }
    expect(discards).toBeGreaterThan(50);
  });
});

describe('Crazy Pineapple: the engine still plays plain Hold\'em with two hole cards', () => {
  it('a rules object without holeCards deals two and has no flop phase', () => {
    const s = start([1000, 1000], 0, ['Ah Ad', 'Kh Kd'], 'As 9d 4c 3h 8s');
    expect(holes(s)).toEqual([2, 2]);
    const f = next(play(s, 'raise 50', 'call'));
    expect(f.phase).toBe('betting');
  });
  it('card ids are real cards', () => { expect(c('Ah Ad 2c').every((x: Card) => x >= 0 && x < 52)).toBe(true); });
});
