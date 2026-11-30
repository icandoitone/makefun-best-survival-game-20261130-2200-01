// Ember Hollow — the things that move: the warden, the gloomhounds, and the
// campfires the warden builds. A hound hunts the player, but light hurts it:
// torchlight slows it and campfire light burns it, so the night is a choice
// between staying in the glow and venturing out for food.
import {
  PLAYER_SPEED, PLAYER_RADIUS, HOUND_SPEED, HOUND_HP, HOUND_DAMAGE,
  HOUND_ATTACK_MS, CAMPFIRE_FUEL_S, CAMPFIRE_LIGHT,
} from './config.js';
import { clamp, distance } from './random.js';

export function makePlayer(x, y) {
  return {
    x, y,
    radius: PLAYER_RADIUS,
    facing: 1, // 1 faces right, -1 faces left
    moving: false,
    walkPhase: 0,
    swingTimer: 0,
    swingTarget: null,
    gatherTarget: null,
    gatherProgress: 0,
    hurtFlash: 0,
    torchLit: false,
  };
}

export function makeHound(x, y) {
  return {
    x, y,
    radius: 17,
    hp: HOUND_HP,
    maxHp: HOUND_HP,
    speed: HOUND_SPEED,
    attackCooldown: 0,
    lunge: 0,
    phase: Math.random() * Math.PI * 2,
    flash: 0,
    dead: false,
  };
}

export function makeCampfire(x, y) {
  return { x, y, fuel: CAMPFIRE_FUEL_S, maxFuel: CAMPFIRE_FUEL_S, light: CAMPFIRE_LIGHT, flame: 0 };
}

export function movePlayer(player, input, dt, world) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    player.x += (dx / len) * PLAYER_SPEED * dt;
    player.y += (dy / len) * PLAYER_SPEED * dt;
    player.facing = dx !== 0 ? Math.sign(dx) : player.facing;
    player.moving = true;
    player.walkPhase += dt * 11;
  } else {
    player.moving = false;
  }
  player.x = clamp(player.x, 24, world.bounds.w - 24);
  player.y = clamp(player.y, 24, world.bounds.h - 24);
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

function lightAt(game, x, y) {
  // How strongly the point is lit by a campfire or the player's torch.
  let lit = 0;
  for (const fire of game.campfires) {
    const d = distance(x, y, fire.x, fire.y);
    if (d < fire.light) lit = Math.max(lit, 1 - d / fire.light);
  }
  if (game.player.torchLit) {
    const d = distance(x, y, game.player.x, game.player.y);
    if (d < 260) lit = Math.max(lit, (1 - d / 260) * 0.8);
  }
  return lit;
}

export function updateHound(hound, game, dt) {
  if (hound.dead) return;
  const player = game.player;
  const d = distance(hound.x, hound.y, player.x, player.y);
  const lit = lightAt(game, hound.x, hound.y);

  if (hound.flash > 0) hound.flash -= dt;
  if (hound.attackCooldown > 0) hound.attackCooldown -= dt;
  if (hound.lunge > 0) hound.lunge -= dt;

  // Campfire light burns a hound that stands in it.
  if (lit > 0.55) {
    hound.hp -= dt * 1.6;
    if (hound.hp <= 0) { hound.dead = true; return; }
  }
  // Torchlight makes hounds hesitate: they slow and keep their distance.
  const speed = HOUND_SPEED * (lit > 0.25 ? 0.45 : 1);
  if (d > player.radius + hound.radius + 2) {
    const nx = (player.x - hound.x) / d;
    const ny = (player.y - hound.y) / d;
    hound.x += nx * speed * dt;
    hound.y += ny * speed * dt;
    hound.phase += dt * 9;
  } else if (hound.attackCooldown <= 0) {
    hound.attackCooldown = HOUND_ATTACK_MS / 1000;
    hound.lunge = 0.25;
    game.damagePlayer(HOUND_DAMAGE, hound);
  }
}

export function updateCampfire(fire, dt) {
  fire.fuel -= dt;
  fire.flame += dt * 9;
}
