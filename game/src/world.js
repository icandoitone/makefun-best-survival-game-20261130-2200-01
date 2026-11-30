// Ember Hollow — the valley itself. generateWorld scatters pines, boulders, berry
// bushes and flint shards across a fixed-seed layout, keeps the central hearth
// clearing open, and hands back the nodes the player can gather from. Nodes carry
// their own remaining yield, so a pine thins out as it is chopped.
import { WORLD_W, WORLD_H, WORLD_SEED } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

export function makeNode(kind, x, y, rng) {
  const base = {
    pine: { yield: 3, hp: 3, radius: 22 },
    boulder: { yield: 3, hp: 3, radius: 24 },
    bush: { yield: 3, hp: 2, radius: 20 },
    flint: { yield: 2, hp: 2, radius: 14 },
  }[kind];
  return {
    kind, x, y,
    yieldLeft: base.yield,
    hp: base.hp,
    maxHp: base.hp,
    radius: base.radius,
    sway: rng() * Math.PI * 2,
    tint: rng(),
  };
}

export function generateWorld() {
  const rng = mulberry32(WORLD_SEED);
  const nodes = [];
  const decor = [];
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  function clearOfCenter(x, y, r) {
    return Math.hypot(x - cx, y - cy) > r;
  }
  function farFromOthers(x, y, min) {
    return nodes.every((n) => Math.hypot(n.x - x, n.y - y) > min);
  }
  function scatter(kind, count, minGap, clearR) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (!clearOfCenter(x, y, clearR) || !farFromOthers(x, y, minGap)) continue;
      nodes.push(makeNode(kind, x, y, rng));
      placed++;
    }
  }

  scatter('pine', 64, 110, 260);
  scatter('boulder', 34, 120, 220);
  scatter('bush', 30, 130, 200);
  scatter('flint', 22, 140, 200);

  for (let i = 0; i < 420; i++) {
    decor.push({
      kind: 'tuft',
      x: range(rng, 30, WORLD_W - 30),
      y: range(rng, 30, WORLD_H - 30),
      s: range(rng, 0.6, 1.4),
      tint: rng(),
    });
  }
  for (let i = 0; i < 60; i++) {
    decor.push({
      kind: 'flower',
      x: range(rng, 60, WORLD_W - 60),
      y: range(rng, 60, WORLD_H - 60),
      s: range(rng, 0.7, 1.3),
      tint: rangeInt(rng, 0, 2),
    });
  }
  for (let i = 0; i < 26; i++) {
    decor.push({
      kind: 'mushroom',
      x: range(rng, 60, WORLD_W - 60),
      y: range(rng, 60, WORLD_H - 60),
      s: range(rng, 0.7, 1.2),
      tint: rng(),
    });
  }

  return {
    nodes,
    decor,
    hearth: { x: cx, y: cy, radius: 150 },
    bounds: { w: WORLD_W, h: WORLD_H },
  };
}

// The node the player's cursor or gather key is reaching for, nearest first.
export function nodeAt(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    if (node.yieldLeft <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}
