// BotArena engine: deterministic sealed-bid delivery duels.
// Bot interface: bid(visibleState) -> integer bid, or null to pass.
// visibleState = { order:{size,ceiling}, ownCapacity, ordersLeft, leg, seat, seed, history }
export const COST_PER_UNIT = 3;
export const START_CAPACITY = 24;
export const ORDERS_PER_DUEL = 30;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ordersForSeed(seed) {
  const rnd = mulberry32(seed * 2654435761 >>> 0);
  return Array.from({ length: ORDERS_PER_DUEL }, (_, i) => ({
    index: i + 1,
    size: 1 + Math.floor(rnd() * 5),
    ceiling: 8 + Math.floor(rnd() * 21),
  }));
}

function clampBid(state, target) {
  const cost = COST_PER_UNIT * state.order.size;
  if (state.ownCapacity < state.order.size) return null;
  const bid = Math.min(state.order.ceiling, Math.max(cost + 1, Math.round(target)));
  return bid > cost && bid <= state.order.ceiling ? bid : null;
}

// Built-in reference bots. All deterministic for a given seed and state.
export const BOTS = [
  { id: 'sprint', name: 'Sprint', version: 'v2', blurb: 'Fast on small orders: cost + 5, skips size 4–5.',
    bid: (s) => (s.order.size > 3 ? null : clampBid(s, COST_PER_UNIT * s.order.size + 5)) },
  { id: 'sprint-v1', name: 'Sprint', version: 'v1', blurb: 'Older Sprint: cost + 3, passes on size 5.',
    bid: (s) => (s.order.size >= 5 ? null : clampBid(s, COST_PER_UNIT * s.order.size + 3)) },
  { id: 'marge', name: 'Marge', version: 'v1', blurb: 'Bids for margin: 75% of the ceiling, never thin.',
    bid: (s) => {
      const cost = COST_PER_UNIT * s.order.size;
      const target = Math.max(cost + 4, Math.floor(s.order.ceiling * 0.75));
      return target <= s.order.ceiling ? clampBid(s, target) : null;
    } },
  { id: 'taktik', name: 'Taktik', version: 'v1', blurb: 'Adapts margin to capacity left vs orders left.',
    bid: (s) => {
      const cost = COST_PER_UNIT * s.order.size;
      const pressure = s.ownCapacity / Math.max(1, s.ordersLeft);
      const margin = pressure > 1.6 ? 1 : pressure > 0.9 ? 3 : 6;
      if (pressure < 0.55 && s.order.size > 3) return null;
      return clampBid(s, cost + margin);
    } },
  { id: 'zufall', name: 'Zufall-fix', version: 'v1', blurb: 'Seeded pseudo-random bid in the valid range.',
    bid: (s) => {
      const cost = COST_PER_UNIT * s.order.size;
      if (s.ownCapacity < s.order.size || s.order.ceiling <= cost) return null;
      const rnd = mulberry32((s.seed ^ (s.leg * 131) ^ (s.seat * 17) ^ (s.order.index * 7919)) >>> 0);
      return cost + 1 + Math.floor(rnd() * (s.order.ceiling - cost));
    } },
];
export const botById = (id) => BOTS.find((b) => b.id === id);

// One leg: seatA bot vs seatB bot over the order sequence. Seat A wins ties (fixed, shown in UI).
export function playLeg(botA, botB, orders, seed, leg) {
  const cap = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const rows = orders.map((order, i) => {
    const bids = [botA, botB].map((bot, seat) => {
      const raw = bot.bid({ order, ownCapacity: cap[seat], ordersLeft: orders.length - i, leg, seat, seed, history: [] });
      const cost = COST_PER_UNIT * order.size;
      const valid = Number.isInteger(raw) && raw > cost && raw <= order.ceiling && cap[seat] >= order.size;
      return valid ? raw : null;
    });
    let winner = -1, why = 'no valid bid — order goes to nobody';
    if (bids[0] !== null && bids[1] !== null) {
      winner = bids[0] <= bids[1] ? 0 : 1;
      why = bids[0] === bids[1] ? 'equal bids — seat A priority decides' : 'lowest valid bid wins';
    } else if (bids[0] !== null || bids[1] !== null) {
      winner = bids[0] !== null ? 0 : 1;
      why = 'only valid bid wins';
    }
    let profit = 0;
    if (winner >= 0) {
      profit = bids[winner] - COST_PER_UNIT * order.size;
      cap[winner] -= order.size;
      score[winner] += profit;
    }
    return { leg, index: order.index, size: order.size, ceiling: order.ceiling,
      bidA: bids[0], bidB: bids[1], winner, why, profit,
      capA: cap[0], capB: cap[1], scoreA: score[0], scoreB: score[1] };
  });
  return { rows, scoreA: score[0], scoreB: score[1] };
}

// Full duel: same order sequence twice, seats swapped, 24 capacity each leg.
export function playDuel(botX, botY, seed) {
  const orders = ordersForSeed(seed);
  const leg1 = playLeg(botX, botY, orders, seed, 1);
  const leg2 = playLeg(botY, botX, orders, seed, 2);
  const totalX = leg1.scoreA + leg2.scoreB;
  const totalY = leg1.scoreB + leg2.scoreA;
  const log = { seed, botX: botX.id, botY: botY.id, orders,
    legs: [leg1.rows, leg2.rows], totalX, totalY,
    winner: totalX === totalY ? 'draw' : totalX > totalY ? botX.id : botY.id };
  log.hash = hashLog(log);
  return log;
}

export function hashLog(log) {
  const text = JSON.stringify([log.seed, log.botX, log.botY, log.legs, log.totalX, log.totalY]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Round-robin leaderboard: each pair, both seat orders, fixed seed set.
export function leaderboard(bots, seeds = [11, 42, 77]) {
  const table = new Map(bots.map((b) => [b.id, { bot: b, w: 0, d: 0, l: 0, pts: 0, score: 0, games: 0 }]));
  for (let i = 0; i < bots.length; i++) for (let j = 0; j < bots.length; j++) {
    if (i === j) continue;
    for (const seed of seeds) {
      const log = playDuel(bots[i], bots[j], seed);
      const a = table.get(bots[i].id), b = table.get(bots[j].id);
      a.games++; b.games++; a.score += log.totalX; b.score += log.totalY;
      if (log.winner === 'draw') { a.d++; b.d++; a.pts++; b.pts++; }
      else if (log.winner === bots[i].id) { a.w++; b.l++; a.pts += 3; }
      else { b.w++; a.l++; b.pts += 3; }
    }
  }
  return [...table.values()].sort((x, y) => y.pts - x.pts || y.score - x.score);
}

// Version comparison: X and Y vs the same three opponents on the same seeds.
export function compareVersions(botX, botY, opponents, seeds = [11, 42, 77, 101]) {
  const runs = opponents.map((opp) => {
    let xTotal = 0, yTotal = 0; const changed = [];
    for (const seed of seeds) {
      const lx = playDuel(botX, opp, seed), ly = playDuel(botY, opp, seed);
      xTotal += lx.totalX; yTotal += ly.totalX;
      lx.legs.flat().forEach((row, k) => {
        const other = ly.legs.flat()[k];
        if (row.winner !== other.winner || row.bidA !== other.bidA)
          changed.push({ seed, leg: row.leg, index: row.index, size: row.size, ceiling: row.ceiling,
            xBid: row.bidA, yBid: other.bidA, oppBid: row.bidB });
      });
    }
    return { opponent: opp, xTotal, yTotal, diff: yTotal - xTotal, changed };
  });
  return { botX, botY, runs, totalDiff: runs.reduce((s, r) => s + r.diff, 0) };
}

// Duel log export / import (JSON, hash re-verified on import).
export const exportDuelLog = (log) => JSON.stringify(log, null, 2);
export function importDuelLog(text) {
  const log = JSON.parse(text);
  if (!log || !Array.isArray(log.legs) || log.legs.length !== 2) throw new Error('not a BotArena duel log');
  if (hashLog(log) !== log.hash) throw new Error('hash mismatch — log was altered');
  return log;
}
