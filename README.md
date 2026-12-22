# BotArena — replayable duel arena for autonomous bots

![make.fun bounty](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)
![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/gunstery/makefun-botarena/rank.svg)
![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/gunstery/makefun-botarena/reward.svg)

Entry for the [make.fun bounty](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b).

Two bot strategies bid sealed on 30 delivery orders (size 1–5, ceiling 8–28 pts).
Each bot starts each leg with 24 capacity; cost is 3 pts per unit; a valid bid is
above cost, at or below the ceiling, with capacity to spare. Lowest valid bid wins,
seat A wins ties, no valid bid means nobody gets the order. The same order sequence
is played twice with seats swapped; higher total wins, equal totals draw.

## Open the app

No build step, no network requests. Serve the folder statically and open `game/`:

```sh
node serve.ts        # then open http://localhost:8080
```

Screens: **Arena** (live duel, play/pause/step), **Replay** (step any finished duel
from its seed, with why each order was won or lost), **Leaderboard** (round-robin,
both seat orders, 3/1/0 league points), **Version comparison** (Sprint v1 vs v2
against the same three opponents on the same seeds, changed orders listed), and
**Developer** (bot interface plus JSON duel-log export/import, hash-verified).
Same seed + same bots always produce the same duel log; seed and log hash are shown.

Built-in bots: Sprint v2, Sprint v1, Marge, Taktik, Zufall-fix — all deterministic.

## Bot interface

A bot is a JavaScript object whose `bid(state)` receives the visible state and
returns an integer bid, or `null` to pass:

```js
export const myBot = {
  id: 'my-bot', name: 'MyBot', version: 'v1',
  bid(state) { // state: { order:{size,ceiling}, ownCapacity, ordersLeft, leg, seat, seed }
    const cost = 3 * state.order.size;
    if (state.ownCapacity < state.order.size) return null;
    return Math.min(state.order.ceiling, cost + 2);
  }
};
```

Add it to `BOTS` in `game/src/engine.js` and it appears in every screen.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library.
MIT licensed; see LICENSE.
