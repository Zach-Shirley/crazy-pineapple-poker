# Crazy Pineapple Poker

No-Limit Hold'em with three hole cards. After the flop comes down, everyone still in secretly throws one hole card away, then the betting continues with two cards each, like normal Hold'em.

**Play:** https://crazy-pineapple-poker.vercel.app

**Status:** Playable (December 2026). Desktop browser is the target; phones work but aren't polished. Bots or friends passing one screen; no online multiplayer.

## How to play

1. Everyone gets **three** hole cards. Preflop betting is normal (blinds, raises, all-ins).
2. The flop is dealt. Before any flop betting, everyone left **discards one hole card**: tap it, or press 1, 2 or 3. You have 20 seconds; running out of time throws away your weakest card for you.
3. The discards are secret and simultaneous. Flop, turn and river then play exactly like Hold'em, with the best five of your two cards and the board.

The fun is in the discard: after seeing the flop you pick the two cards that fit it. A pair of aces with a stray 2 is easy; a flush draw against a made pair is not.

## The bots

Before the flop a bot judges its best two of three cards and plays a little looser, because it keeps a choice. On the flop it simulates each of the three possible two-card hands against the board and keeps the one with the best equity. Harder bots simulate more; easy bots sometimes throw away the second-best card.

## Rules decided here

- Folded players keep their cards (nobody sees them) and don't discard.
- All-in before the flop: everyone still discards, then the board runs out.
- The discard is part of the engine (`rules.holeCards`, a decision phase with `when: 'flop'`), so other variants can use it.

## Extras

- **Discard coach:** the Hint button on the discard panel runs a quick simulation and highlights the card to throw, with the odds of that discard against the worst one.
- **Stats tab:** your win rate, net chips and a hand-by-hand history, kept across reloads.

## Verification

- `npm test`: starter tests plus 20 for this variant: dealing three cards, the discard opening only after the flop and only for live players, secrecy, discards leaving the deck, all-in runouts, chip conservation, the discard choice for each bot level, and 400 bot hands with every chip counted.
- `npm run build`, and a browser play-through. The build also works under a base path (`BASE_PATH=/play/crazy-pineapple-poker/`).

## Run it

```
npm ci
npm run dev    # http://127.0.0.1:5471
npm test
```

## Story and credits

A variant of the Foundry poker starter (engine, bots, table UI). The variant is `src/variant/crazy-pineapple.ts`; the discard screen is `src/ui/DiscardPanel.tsx`; the engine gained 3-card dealing and flop-time decision phases in `src/engine/hand.ts`.

Zach Shirley directed the project and chose the rules; the code was written with AI assistance (Claude). Fonts: Inter and Unbounded via Fontsource (OFL).

All rights reserved; source is public to read.
