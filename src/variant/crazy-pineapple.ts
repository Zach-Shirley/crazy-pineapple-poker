import type { BotContext, ChoiceContext } from '../bots/bot';
import { chenScore, estimateEquity } from '../bots/equity';
import type { Card } from '../engine/cards';
import type { DecisionPhase, Rules } from '../engine/rules';
import { STANDARD_RULES } from '../engine/rules';
import type { PlayerAction } from '../engine/types';
import type { Variant } from './types';

/**
 * Crazy Pineapple: three hole cards. Preflop betting is normal. After the flop is dealt,
 * everyone still in secretly throws one hole card away, then the flop betting starts
 * with everyone down to two cards. From there it is plain Hold'em.
 */
export const discardPhase: DecisionPhase = {
  id: 'discard',
  when: 'flop',
  title: 'Discard one',
  prompt: 'Throw away one hole card. You keep the other two.',
  options: [
    { id: 'd0', label: 'Card 1', tone: 'neutral' },
    { id: 'd1', label: 'Card 2', tone: 'neutral' },
    { id: 'd2', label: 'Card 3', tone: 'neutral' },
  ],
  secret: true,
  defaultChoice: 'd2',
  trigger: (s) => s.players.filter((p) => !p.folded && p.hole.length === 3).map((p) => p.id),
  resolve: (_s, choices) => ({
    kind: 'showdown',
    discard: Object.fromEntries(Object.entries(choices).map(([id, c]) => [id, Number(c.slice(1))])),
    note: 'Everyone discards down to two cards',
  }),
};

export const crazyPineappleRules: Rules = {
  ...STANDARD_RULES,
  id: 'crazy-pineapple',
  holeCards: 3,
  decisionPhases: [discardPhase],
};

/** The two cards from three that make the best starting hand (Chen score). */
export function bestPair(hole: readonly Card[]): [Card, Card] {
  let best: [Card, Card] = [hole[0], hole[1]];
  let score = -99;
  for (let i = 0; i < hole.length; i++) {
    for (let j = i + 1; j < hole.length; j++) {
      const sc = chenScore(hole[i], hole[j]);
      if (sc > score) { score = sc; best = [hole[i], hole[j]]; }
    }
  }
  return best;
}

/** Index of the hole card to throw away: the one whose removal leaves the best two-card hand on this flop. */
export function bestDiscard(
  hole: readonly Card[], board: readonly Card[], opponents: number, iterations = 250, rand: () => number = Math.random, rules: Rules = crazyPineappleRules,
): { index: number; equities: number[] } {
  const equities = hole.map((_, drop) => {
    const keep = hole.filter((__, k) => k !== drop) as Card[];
    return estimateEquity(keep, board as Card[], Math.max(1, opponents), iterations, rand, rules).equity;
  });
  let index = 0;
  equities.forEach((e, k) => { if (e > equities[index]) index = k; });
  return { index, equities };
}

function chooseDiscard(ctx: ChoiceContext): string {
  if (ctx.decision.phaseId !== 'discard') return ctx.decision.defaultChoice;
  const { view, difficulty } = ctx;
  const rand = ctx.rand ?? Math.random;
  const me = view.players.find((p) => p.id === view.viewerId)!;
  const hole = me.hole.filter((c): c is Card => c !== null);
  if (hole.length !== 3) return ctx.decision.defaultChoice;
  const opponents = view.players.filter((p) => p.id !== me.id && !p.folded).length;
  const iterations = difficulty === 'easy' ? 80 : difficulty === 'medium' ? 220 : 500;
  const { index, equities } = bestDiscard(hole, view.board, opponents, iterations, rand, ctx.rules ?? crazyPineappleRules);
  // Easy bots sometimes throw away the second-best card.
  if (difficulty === 'easy' && rand() < 0.25) {
    const order = equities.map((e, k) => ({ e, k })).sort((a, b) => b.e - a.e);
    return `d${order[1].k}`;
  }
  return `d${index}`;
}

/** Preflop the bot holds three cards: judge the best two, and play a little looser because it keeps a choice. */
function decide(ctx: BotContext, fallback: (c: BotContext) => PlayerAction): PlayerAction {
  const view = ctx.view;
  const me = view.players.find((p) => p.id === view.viewerId);
  if (!me || me.hole.length !== 3 || me.hole.some((c) => c === null)) return fallback(ctx);
  const two = bestPair(me.hole as Card[]);
  const players = view.players.map((p) => (p.id === me.id ? { ...p, hole: two } : p));
  return fallback({
    ...ctx,
    view: { ...view, players },
    personality: { ...ctx.personality, tightness: ctx.personality.tightness - 1 },
  });
}

export const crazyPineapple: Variant = {
  rules: crazyPineappleRules,
  name: 'Crazy Pineapple',
  tagline: 'Three hole cards. After the flop, throw one away.',
  howToPlay: [
    'Everyone is dealt three hole cards. Preflop betting is normal.',
    'When the flop comes down, everyone still in secretly discards one hole card. You keep two.',
    'Then the flop betting starts, and from there it is plain No-Limit Hold\'em.',
    'You have 20 seconds to discard. Running out of time throws away your third card.',
    'The discard is a real decision: pick the two cards that fit the flop, not just the two best starting cards.',
  ],
  feltLabel: 'CRAZY PINEAPPLE',
  seats: { min: 2, max: 6 },
  bots: { choose: chooseDiscard, decide },
};
