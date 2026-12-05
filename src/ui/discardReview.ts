import type { DiscardReview } from './discardMath';

/** Reviews of the viewing human's discards, keyed by hand number and player id. Only the player's own choice is stored. */
const store = new Map<string, DiscardReview>();
const key = (hand: number, id: string) => `${hand}:${id}`;

export function recordDiscardReview(hand: number, id: string, r: DiscardReview) {
  store.set(key(hand, id), r);
}

export function getDiscardReview(hand: number, id: string): DiscardReview | undefined {
  return store.get(key(hand, id));
}

/** All reviews recorded for a hand, by player id. */
export function reviewsForHand(hand: number): Record<string, DiscardReview> {
  const out: Record<string, DiscardReview> = {};
  for (const [k, r] of store) {
    const [h, ...rest] = k.split(':');
    if (Number(h) === hand) out[rest.join(':')] = r;
  }
  return out;
}

export function clearDiscardReviews() { store.clear(); }
