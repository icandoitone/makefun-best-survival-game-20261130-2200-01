// Ember Hollow — everything the eye sees, drawn with plain canvas 2D. The valley
// is painted in layered greens and earth, the warden and the gloomhounds are
// simple readable shapes with a clear silhouette, and night is a dark veil with
// warm holes cut out where torchlight and campfire glow. The HUD is drawn in the
// same palette as the world, so the whole screen reads as one place.
import { VIEW_W, VIEW_H, HEALTH_MAX, HUNGER_MAX, RECIPES, RESOURCE_NAMES } from './config.js';
import { clamp, lerp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function skyColors(dayFrac) {
  // Returns [groundTop, groundBottom, tint, darkness] for this moment of the day.
  if (dayFrac < 0.6) return ['#7fae62', '#5d8f4a', 'rgba(255,244,180,0.06)', 0];
  if (dayFrac < 0.66) { // dusk: the light goes amber
    const t = (dayFrac - 0.6) / 0.06;
    return ['#8a7a4e', '#6d5a38', `rgba(255,170,80,${0.06 + t * 0.1})`, t * 0.25];
  }
  if (dayFrac < 0.92) return ['#3d4a5e', '#2c3648', 'rgba(40,60,120,0.12)', 0.62];
  const t = (dayFrac - 0.92) / 0.08; // dawn: cold blue warming up
  return ['#5d6a58', '#46543f', `rgba(255,200,120,${0.12 * (1 - t)})`, 0.62 * (1 - t)];
}

export function drawGround(ctx, game, camera, time) {
  const [top, bottom, tint] = skyColors(game.dayFrac);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Soft mottled patches so the ground is not one flat colour.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (let i = 0; i < game.world.decor.length; i++) {
    const d = game.world.decor[i];
    if (d.x < camera.x - 40 || d.x > camera.x + VIEW_W + 40) continue;
    if (d.y < camera.y - 40 || d.y > camera.y + VIEW_H + 40) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = d.tint > 0.5 ? 'rgba(46,94,42,0.7)' : 'rgba(120,150,70,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 5 * d.s, d.y);
      ctx.lineTo(d.x - 2 * d.s, d.y - 9 * d.s);
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 11 * d.s);
      ctx.moveTo(d.x + 5 * d.s, d.y);
      ctx.lineTo(d.x + 2 * d.s, d.y - 9 * d.s);
      ctx.stroke();
    } else if (d.kind === 'flower') {
      const colors = ['#e8e4f2', '#f2c94c', '#e88ca0'];
      ctx.fillStyle = colors[d.tint];
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4 * d.s, 3.5 * d.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3f6b35';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 4 * d.s);
      ctx.stroke();
    } else {
      ctx.fillStyle = d.tint > 0.5 ? '#c9a86a' : '#b98d4f';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 3 * d.s, 5 * d.s, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f4ead2';
      ctx.fillRect(d.x - 3 * d.s, d.y - 7 * d.s, 2 * d.s, 2 * d.s);
      ctx.fillRect(d.x + 1 * d.s, d.y - 6 * d.s, 2 * d.s, 2 * d.s);
    }
  }

  // The hearth clearing: a ring of old stones where a fire belongs.
  const h = game.world.hearth;
  ctx.strokeStyle = 'rgba(90,90,96,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214,196,150,0.35)';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.radius - 6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.arc(h.x + Math.cos(a) * 26, h.y + Math.sin(a) * 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,28,26,0.8)';
  ctx.beginPath();
  ctx.arc(h.x, h.y, 12, 0, Math.PI * 2);
  ctx.fill();

  // World edge: a dark tree line hems the valley in.
  ctx.fillStyle = 'rgba(28,48,30,0.9)';
  ctx.fillRect(0, 0, 26, game.world.bounds.h);
  ctx.fillRect(game.world.bounds.w - 26, 0, 26, game.world.bounds.h);
  ctx.fillRect(0, 0, game.world.bounds.w, 26);
  ctx.fillRect(0, game.world.bounds.h - 26, game.world.bounds.w, 26);
  ctx.restore();

  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawPine(ctx, node, time) {
  const sway = Math.sin(time * 0.001 + node.sway) * 2;
  const thin = node.yieldLeft / node.maxHp;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(node.x - 4, node.y - 6, 8, 16);
  const greens = ['#2e6b34', '#35803c', '#2a5c2e'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[(i + (node.tint > 0.5 ? 1 : 0)) % 3];
    const w = 34 - i * 9;
    const y = node.y - 14 - i * 16;
    ctx.beginPath();
    ctx.moveTo(node.x - w / 2 + sway * (i + 1) * 0.3, y + 14);
    ctx.lineTo(node.x + sway * (i + 1) * 0.3, y - 12);
    ctx.lineTo(node.x + w / 2 + sway * (i + 1) * 0.3, y + 14);
    ctx.closePath();
    ctx.fill();
  }
  if (thin < 1) { // a chopped pine shows its stump rings
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 8, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoulder(ctx, node) {
  ctx.fillStyle = '#8b8f96';
  ctx.beginPath();
  ctx.ellipse(node.x, node.y, node.radius, node.radius * 0.75, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9adb4';
  ctx.beginPath();
  ctx.ellipse(node.x - 6, node.y - 6, node.radius * 0.55, node.radius * 0.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(node.x - 8, node.y - 9, 6, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, node, time) {
  const bob = Math.sin(time * 0.002 + node.sway) * 1.5;
  ctx.fillStyle = '#2f6b2a';
  for (const [ox, oy, r] of [[-10, 2, 11], [8, 0, 12], [0, -6, 12]]) {
    ctx.beginPath();
    ctx.arc(node.x + ox, node.y + oy + bob * 0.3, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (node.yieldLeft > 0) {
    ctx.fillStyle = '#d94f5c';
    const berries = [[-8, -2], [6, -8], [10, 4], [-2, 6], [0, -10]];
    for (let i = 0; i < node.yieldLeft; i++) {
      const [bx, by] = berries[i];
      ctx.beginPath();
      ctx.arc(node.x + bx, node.y + by, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFlint(ctx, node) {
  ctx.fillStyle = '#5d6068';
  ctx.beginPath();
  ctx.moveTo(node.x - 9, node.y + 6);
  ctx.lineTo(node.x - 3, node.y - 10);
  ctx.lineTo(node.x + 8, node.y - 4);
  ctx.lineTo(node.x + 6, node.y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(node.x - 3, node.y - 10);
  ctx.lineTo(node.x + 2, node.y - 1);
  ctx.stroke();
}

export function drawNodes(ctx, game, camera, time) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  const sorted = [...game.world.nodes].sort((a, b) => a.y - b.y);
  for (const node of sorted) {
    if (node.x < camera.x - 60 || node.x > camera.x + VIEW_W + 60) continue;
    if (node.y < camera.y - 80 || node.y > camera.y + VIEW_H + 60) continue;
    if (node.kind === 'pine') drawPine(ctx, node, time);
    else if (node.kind === 'boulder') drawBoulder(ctx, node);
    else if (node.kind === 'bush') drawBush(ctx, node, time);
    else drawFlint(ctx, node);
    // A node being gathered shows its remaining strength.
    if (game.player.gatherTarget === node) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(node.x - 22, node.y - node.radius - 16, 44, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(node.x - 21, node.y - node.radius - 15, 42 * clamp(game.player.gatherProgress, 0, 1), 4);
    }
  }
  ctx.restore();
}

export function drawCampfires(ctx, game, camera, time) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const fire of game.campfires) {
    const flick = Math.sin(fire.flame) * 3 + Math.sin(fire.flame * 2.7) * 2;
    ctx.fillStyle = 'rgba(255,150,50,0.18)';
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, 56 + flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a7a80';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fire.x + Math.cos(a) * 18, fire.y + Math.sin(a) * 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5b3a22';
    ctx.save();
    ctx.translate(fire.x, fire.y);
    ctx.rotate(0.5);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.rotate(-1.0);
    ctx.fillRect(-14, -3, 28, 6);
    ctx.restore();
    const h = 32 + flick * 0.8;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(fire.x - 14, fire.y);
    ctx.quadraticCurveTo(fire.x - 8, fire.y - h, fire.x, fire.y - h - 8);
    ctx.quadraticCurveTo(fire.x + 8, fire.y - h, fire.x + 14, fire.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(fire.x - 7, fire.y);
    ctx.quadraticCurveTo(fire.x - 4, fire.y - h * 0.55, fire.x, fire.y - h * 0.6);
    ctx.quadraticCurveTo(fire.x + 4, fire.y - h * 0.55, fire.x + 7, fire.y);
    ctx.closePath();
    ctx.fill();
    // Fuel that is left, as a small ember bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(fire.x - 20, fire.y + 24, 40, 5);
    ctx.fillStyle = '#ff7a2e';
    ctx.fillRect(fire.x - 19, fire.y + 25, 38 * clamp(fire.fuel / fire.maxFuel, 0, 1), 3);
  }
  ctx.restore();
}

export function drawPlayer(ctx, game, camera, time) {
  const p = game.player;
  ctx.save();
  ctx.translate(p.x - camera.x, p.y - camera.y);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 0.03);
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 0.002) * 1;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(-11, 12);
  ctx.quadraticCurveTo(-13, -6 + bob * 0.4, 0, -10 + bob * 0.4);
  ctx.quadraticCurveTo(13, -6 + bob * 0.4, 11, 12);
  ctx.closePath();
  ctx.fill();
  // Hooded head
  ctx.fillStyle = '#8d5a35';
  ctx.beginPath();
  ctx.arc(0, -16 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(p.facing * 3, -15 + bob * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#221610';
  ctx.fillRect(p.facing * 4 - 1, -17 + bob * 0.4, 2, 2);
  // Belt and satchel
  ctx.fillStyle = '#4a2f1d';
  ctx.fillRect(-11, 2, 22, 3);
  ctx.fillStyle = '#c9a06a';
  ctx.fillRect(p.facing > 0 ? 6 : -13, 0, 7, 9);
  // Axe in hand when owned, torch flame when lit
  if (game.inventory.axe > 0) {
    const swing = p.swingTimer > 0 ? Math.sin((1 - p.swingTimer / 0.3) * Math.PI) * -1.2 : 0;
    ctx.save();
    ctx.translate(p.facing * 12, -2);
    ctx.rotate(p.facing * 0.5 + swing * p.facing);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-1, -14, 3, 20);
    ctx.fillStyle = '#b9bec6';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(10, -10);
    ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (p.torchLit) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-p.facing * 16 - 1, -8, 3, 12);
    ctx.fillStyle = '#ffb13d';
    ctx.beginPath();
    ctx.arc(-p.facing * 15, -11 + Math.sin(time * 0.02) * 1.5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(-p.facing * 15, -11, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHounds(ctx, game, camera, time) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const hound of game.hounds) {
    if (hound.dead) continue;
    ctx.save();
    ctx.translate(hound.x, hound.y);
    if (hound.flash > 0) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = hound.x < game.player.x ? 1 : -1;
    const run = Math.sin(hound.phase) * 2;
    // Body, low and long, built to read as a wolf at a glance.
    ctx.fillStyle = '#23202e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head with ears
    ctx.beginPath();
    ctx.arc(dir * 18, -6 + run * 0.3, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dir * 14, -13);
    ctx.lineTo(dir * 17, -22);
    ctx.lineTo(dir * 21, -13);
    ctx.closePath();
    ctx.fill();
    // Snout
    ctx.fillStyle = '#17141f';
    ctx.beginPath();
    ctx.ellipse(dir * 26, -4, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs
    ctx.strokeStyle = '#23202e';
    ctx.lineWidth = 4;
    for (const [lx, phase] of [[-12, 0], [-4, Math.PI], [6, Math.PI], [13, 0]]) {
      ctx.beginPath();
      ctx.moveTo(lx, 6);
      ctx.lineTo(lx + Math.sin(hound.phase + phase) * 4, 13);
      ctx.stroke();
    }
    // Tail
    ctx.beginPath();
    ctx.moveTo(-dir * 18, -2);
    ctx.quadraticCurveTo(-dir * 30, -8 + run, -dir * 28, 2);
    ctx.stroke();
    // Glowing eyes — the first thing you see in the dark.
    ctx.fillStyle = '#ff4d3d';
    ctx.beginPath();
    ctx.arc(dir * 20, -8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb13d';
    ctx.beginPath();
    ctx.arc(dir * 20, -8, 1, 0, Math.PI * 2);
    ctx.fill();
    // Health pips
    if (hound.hp < hound.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-14, -30, 28, 4);
      ctx.fillStyle = '#ff4d3d';
      ctx.fillRect(-13, -29, 26 * (hound.hp / hound.maxHp), 2);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawParticles(ctx, game, camera) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  for (const pt of game.particles) {
    const life = pt.life / pt.maxLife;
    ctx.globalAlpha = clamp(life, 0, 1);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'ember') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * life + 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'leaf') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size, -pt.size / 2, pt.size * 2, pt.size);
      ctx.restore();
    } else {
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// The night veil is painted on its own offscreen canvas: the dark is punched
// with light there, then laid over the scene. (Cutting the holes on the main
// canvas would erase the ground, the fire and the warden too.)
let veilCanvas = null;

export function drawNightVeil(ctx, game, time) {
  const [, , , darkness] = skyColors(game.dayFrac);
  if (darkness <= 0.02) return;
  if (!veilCanvas) {
    veilCanvas = document.createElement('canvas');
    veilCanvas.width = VIEW_W;
    veilCanvas.height = VIEW_H;
  }
  const veil = veilCanvas.getContext('2d');
  veil.clearRect(0, 0, VIEW_W, VIEW_H);
  veil.fillStyle = `rgba(8,12,34,${darkness})`;
  veil.fillRect(0, 0, VIEW_W, VIEW_H);
  veil.globalCompositeOperation = 'destination-out';
  const lights = [];
  for (const fire of game.campfires) lights.push([fire.x, fire.y, fire.light]);
  const p = game.player;
  lights.push([p.x, p.y, p.torchLit ? 260 : 120]);
  for (const [wx, wy, r] of lights) {
    const sx = wx - game.camera.x;
    const sy = wy - game.camera.y;
    const flick = 1 + Math.sin(time * 0.011 + wx) * 0.04;
    const grad = veil.createRadialGradient(sx, sy, r * 0.08, sx, sy, r * flick);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.75)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    veil.fillStyle = grad;
    veil.beginPath();
    veil.arc(sx, sy, r * flick, 0, Math.PI * 2);
    veil.fill();
  }
  veil.globalCompositeOperation = 'source-over';
  ctx.drawImage(veilCanvas, 0, 0);
  // Warm glow pools on top, so firelight feels warm instead of just less dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fire of game.campfires) {
    const sx = fire.x - game.camera.x;
    const sy = fire.y - game.camera.y;
    const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, fire.light * 0.7);
    grad.addColorStop(0, 'rgba(255,150,50,0.20)');
    grad.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, fire.light * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10,12,10,0.6)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
}

export function drawHud(ctx, game) {
  const pad = 14;
  // Top-left: health and hunger.
  bar(ctx, pad, pad, 210, 22, game.health / HEALTH_MAX, '#d94f5c', `${Math.ceil(game.health)} / ${HEALTH_MAX}`, 'HP');
  bar(ctx, pad, pad + 28, 210, 22, game.hunger / HUNGER_MAX, '#e8a13c', `${Math.ceil(game.hunger)} / ${HUNGER_MAX}`, 'FOOD');
  // Top-center: day dial.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(10,12,10,0.6)';
  roundRect(ctx, cx - 110, pad, 220, 50, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${game.day}`, cx, pad + 18);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, pad + 37, 9, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + game.dayFrac * Math.PI * 2;
  const sunX = cx + Math.cos(ang) * 9;
  const sunY = pad + 37 + Math.sin(ang) * 9;
  ctx.fillStyle = game.isNight ? '#cdd6f4' : '#ffd166';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  const phaseLabel = game.dayFrac < 0.6 ? 'Daylight — gather while you can'
    : game.dayFrac < 0.66 ? 'Dusk — light the fire'
    : game.dayFrac < 0.92 ? 'Night — stay in the light'
    : 'Dawn — the fire has burned out';
  ctx.fillText(phaseLabel, cx, pad + 66);
  // Top-right: score.
  ctx.fillStyle = 'rgba(10,12,10,0.6)';
  roundRect(ctx, VIEW_W - pad - 190, pad, 190, 50, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Hounds driven off: ${game.houndsDrivenOff}`, VIEW_W - pad - 12, pad + 18);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Gathered: ${game.gatheredTotal}  •  Built: ${game.builtTotal}`, VIEW_W - pad - 12, pad + 36);

  // Bottom: satchel slots.
  const inv = game.inventory;
  const slots = [
    ['wood', 'WOOD', '#c9a06a'],
    ['stone', 'STONE', '#9aa0a8'],
    ['flint', 'FLINT', '#6d7078'],
    ['berry', 'BERRY', '#b48ce8'],
    ['torch', 'TORCH', '#ffb13d'],
    ['axe', 'AXE', '#b9bec6'],
    ['meal', 'MEAL', '#e8a13c'],
  ];
  const slotW = 74;
  const slotH = 52;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  let sx = (VIEW_W - totalW) / 2;
  const sy = VIEW_H - slotH - 12;
  ctx.textAlign = 'center';
  for (const [key, icon, color] of slots) {
    const count = inv[key] || 0;
    ctx.fillStyle = count > 0 ? 'rgba(20,24,20,0.78)' : 'rgba(20,24,20,0.45)';
    roundRect(ctx, sx, sy, slotW, slotH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(icon, sx + slotW / 2, sy + 20);
    ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.5)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`${count}`, sx + slotW / 2, sy + 40);
    ctx.fillStyle = color;
    ctx.fillRect(sx + 8, sy + slotH - 5, slotW - 16, 3);
    sx += slotW + 8;
  }

  // Crafting buttons, above the satchel.
  const keys = ['torch', 'axe', 'campfire', 'meal'];
  const btnW = 168;
  const btnH = 40;
  const btnTotal = keys.length * btnW + (keys.length - 1) * 10;
  let bx = (VIEW_W - btnTotal) / 2;
  const by = sy - btnH - 10;
  game.craftButtons = [];
  for (const key of keys) {
    const recipe = RECIPES[key];
    const nearFire = game.nearCampfire();
    const affordable = game.canCraftNow(key);
    const label = `${recipe.verb} ${recipe.name}`;
    const cost = recipe.cost.map(([k, n]) => `${n} ${RESOURCE_NAMES[k]}`).join(' + ');
    const hover = game.input.mouseX >= bx && game.input.mouseX <= bx + btnW
      && game.input.mouseY >= by && game.input.mouseY <= by + btnH;
    ctx.fillStyle = affordable ? (hover ? '#3f7a3a' : '#2f6b2a') : 'rgba(20,24,20,0.6)';
    roundRect(ctx, bx, by, btnW, btnH, 8);
    ctx.fill();
    ctx.strokeStyle = affordable ? '#7fc97a' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, bx + btnW / 2, by + 15);
    ctx.fillStyle = affordable ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.5)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(cost + (recipe.needsFire ? ' @ fire' : ''), bx + btnW / 2, by + 30);
    game.craftButtons.push({ key, x: bx, y: by, w: btnW, h: btnH });
    bx += btnW + 10;
  }

  // Toasts: the game's running commentary, newest at the bottom.
  ctx.textAlign = 'left';
  let ty = sy - btnH - 44;
  for (let i = game.toasts.length - 1; i >= 0; i--) {
    const toast = game.toasts[i];
    ctx.globalAlpha = clamp(toast.life / 1.2, 0, 1);
    ctx.font = '14px system-ui, sans-serif';
    const w = ctx.measureText(toast.text).width + 18;
    ctx.fillStyle = 'rgba(10,12,10,0.65)';
    roundRect(ctx, pad, ty - 15, w, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(toast.text, pad + 9, ty + 1);
    ty -= 30;
  }
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('Ember Hollow', VIEW_W / 2, 210);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('A warden. A valley. One small fire against the dark.', VIEW_W / 2, 252);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,232,213,0.9)';
  const lines = [
    'Gather wood, stone, flint and berries while the sun is up.',
    'Craft a torch, an axe and a campfire — then cook what you gathered.',
    'When night falls the gloomhounds come. Light is your wall: stay in it, or swing.',
    'Eat before hunger eats you. Survive as many days as you can.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 310 + i * 28));
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Click or press any key to begin', VIEW_W / 2, 470);
  ctx.fillStyle = 'rgba(242,232,213,0.7)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD move • Click gather / swing • E gather • Q eat • F torch • C campfire', VIEW_W / 2, 500);
}

export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10,6,8,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('The Hollow claims another warden', VIEW_W / 2, 260);
  ctx.fillStyle = '#f2e8d5';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`You survived ${game.day - 1} ${game.day - 1 === 1 ? 'day' : 'days'} — ${game.gatheredTotal} things gathered, ${game.houndsDrivenOff} hounds driven off.`, VIEW_W / 2, 320);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Press R to kindle the fire again', VIEW_W / 2, 380);
}
