// Ember Hollow — the game itself: state, the day-night clock, gathering, combat,
// crafting, hunger and the loop that ties them together. The warden gathers by
// day, crafts answers to the night, and survives or falls by how well the two
// halves of the day are spent.
import {
  VIEW_W, VIEW_H, DAY_LENGTH_MS, NIGHT_START, GATHER_MS, AXE_GATHER_MS,
  HUNGER_MAX, HEALTH_MAX, HUNGER_DRAIN_PER_S, HUNGER_DRAIN_NIGHT_PER_S,
  STARVE_DPS, BERRY_FOOD, MEAL_FOOD, CAMPFIRE_HEAL_PER_S, PLAYER_REACH,
  HOUND_SPAWN_NIGHT, HOUND_SPAWN_PER_NIGHT,
} from './config.js';
import { clamp, distance, lerp, mulberry32, range } from './random.js';
import { generateWorld, nodeAt } from './world.js';
import { makePlayer, makeHound, makeCampfire, movePlayer, updateHound, updateCampfire } from './entities.js';
import { makeInventory, addItem, canCraft, craft, nodeDrop } from './crafting.js';
import { SoundBank } from './audio.js';
import { makeInput, attachInput, consumePresses } from './input.js';
import {
  drawGround, drawNodes, drawCampfires, drawPlayer, drawHounds,
  drawParticles, drawNightVeil, drawHud, drawTitle, drawGameOver,
} from './render.js';
import { applyShotStaging } from './states.js';

export class EmberHollowGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = makeInput();
    attachInput(canvas, this.input);
    this.sounds = new SoundBank();
    this.state = 'title'; // title | playing | dead
    this.shotMode = null;
    this.camera = { x: 0, y: 0 };
    this.craftButtons = [];
    this.toasts = [];
    this.particles = [];
    this.lastTime = 0;
    this.reset();
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) applyShotStaging(this, shot);
  }

  reset() {
    this.world = generateWorld();
    this.player = makePlayer(this.world.hearth.x, this.world.hearth.y + 90);
    this.inventory = makeInventory();
    this.campfires = [];
    this.hounds = [];
    this.particles = [];
    this.toasts = [];
    this.health = HEALTH_MAX;
    this.hunger = HUNGER_MAX;
    this.day = 1;
    this.dayFrac = 0.12;
    this.dayTimeMs = this.dayFrac * DAY_LENGTH_MS;
    this.isNight = false;
    this.nightSpawned = false;
    this.gatheredTotal = 0;
    this.builtTotal = 0;
    this.houndsDrivenOff = 0;
    this.time = 0;
    this.rain = 0;
    this.rainTimer = 12000;
    this.rng = mulberry32(987654321);
  }

  get dayFracNow() {
    return this.dayTimeMs / DAY_LENGTH_MS;
  }

  addToast(text) {
    this.toasts.push({ text, life: 5 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  nearCampfire() {
    return this.campfires.some((f) => distance(this.player.x, this.player.y, f.x, f.y) < 190);
  }

  canCraftNow(key) {
    return canCraft(this.inventory, key, this.nearCampfire()).ok;
  }

  damagePlayer(amount, from) {
    if (this.state !== 'playing') return;
    this.health -= amount;
    this.player.hurtFlash = 0.4;
    this.sounds.hurt();
    this.spawnParticles(this.player.x, this.player.y, 8, '#d94f5c', 'spark');
    if (this.health <= 0) {
      this.health = 0;
      this.state = 'dead';
      this.sounds.stopNightDrone();
    }
  }

  spawnParticles(x, y, count, color, shape) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + range(this.rng, -12, 12),
        y: y + range(this.rng, -12, 12),
        vx: range(this.rng, -30, 30),
        vy: range(this.rng, -50, -10),
        life: range(this.rng, 0.4, 0.9),
        maxLife: 0.9,
        size: range(this.rng, 2, 4.5),
        color,
        shape,
        rot: range(this.rng, 0, Math.PI),
      });
    }
  }

  spawnNightHounds() {
    const count = HOUND_SPAWN_NIGHT + (this.day - 1) * HOUND_SPAWN_PER_NIGHT;
    for (let i = 0; i < count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const dist = range(this.rng, 480, 640);
      const x = clamp(this.player.x + Math.cos(angle) * dist, 40, this.world.bounds.w - 40);
      const y = clamp(this.player.y + Math.sin(angle) * dist, 40, this.world.bounds.h - 40);
      this.hounds.push(makeHound(x, y));
    }
    this.addToast(`Night ${this.day} — ${count} gloomhounds rise from the dark.`);
    this.sounds.startNightDrone();
  }

  startGather(node) {
    this.player.gatherTarget = node;
    this.player.gatherProgress = 0;
  }

  finishGather(node) {
    const drop = nodeDrop(node.kind, this.inventory.axe > 0);
    node.yieldLeft -= 1;
    node.hp -= 1;
    addItem(this.inventory, drop.kind, drop.amount);
    this.gatheredTotal += drop.amount;
    this.sounds.pickup();
    this.spawnParticles(node.x, node.y - 10, 6, drop.kind === 'wood' ? '#c9a06a' : drop.kind === 'berry' ? '#d94f5c' : '#b9bec6', 'spark');
    const names = { wood: 'wood', stone: 'stone', flint: 'flint', berry: 'berries' };
    this.addToast(`+${drop.amount} ${names[drop.kind]}`);
    if (node.yieldLeft <= 0) {
      this.addToast(node.kind === 'pine' ? 'The pine is spent.' : node.kind === 'bush' ? 'The bush is picked clean.' : 'Nothing left here.');
    }
    this.player.gatherTarget = null;
    this.player.gatherProgress = 0;
  }

  swingAt(wx, wy) {
    const p = this.player;
    p.swingTimer = 0.3;
    this.sounds.swing();
    let hit = false;
    for (const hound of this.hounds) {
      if (hound.dead) continue;
      const d = distance(wx, wy, hound.x, hound.y);
      if (d < PLAYER_REACH + hound.radius) {
        hound.hp -= this.inventory.axe > 0 ? 2 : 1;
        hound.flash = 0.25;
        const kd = Math.max(1, distance(p.x, p.y, hound.x, hound.y));
        hound.x += ((hound.x - p.x) / kd) * 46;
        hound.y += ((hound.y - p.y) / kd) * 46;
        this.spawnParticles(hound.x, hound.y, 7, '#ff4d3d', 'spark');
        hit = true;
        if (hound.hp <= 0) {
          hound.dead = true;
          this.houndsDrivenOff += 1;
          this.sounds.houndDie();
          this.addToast('A gloomhound dissolves into ash.');
        }
      }
    }
    if (!hit) {
      // A swing at a node gathers from it instead.
      const node = nodeAt(this.world, wx, wy, PLAYER_REACH);
      if (node && distance(p.x, p.y, node.x, node.y) < PLAYER_REACH + node.radius + 30) {
        this.startGather(node);
        this.sounds.chop();
      }
    }
  }

  tryCraft(key) {
    const check = canCraft(this.inventory, key, this.nearCampfire());
    if (!check.ok) {
      this.addToast(check.why);
      this.sounds.denied();
      return;
    }
    const result = craft(this.inventory, key, this.nearCampfire());
    if (!result.ok) return;
    this.sounds.craft();
    if (key === 'campfire') {
      const p = this.player;
      this.campfires.push(makeCampfire(p.x + p.facing * 40, p.y + 26));
      this.builtTotal += 1;
      this.sounds.fireLit();
      this.addToast('Campfire built — its light burns the hounds.');
    } else if (key === 'torch') {
      this.player.torchLit = true;
      this.builtTotal += 1;
      this.addToast('Ember Torch lit — the dark keeps its distance.');
    } else if (key === 'axe') {
      this.builtTotal += 1;
      this.addToast('Stone Axe ready — gathering is twice as fast.');
    } else if (key === 'meal') {
      this.hunger = clamp(this.hunger + MEAL_FOOD, 0, HUNGER_MAX);
      this.sounds.eat();
      this.addToast('Roast Berries — warm, sweet, and filling.');
    }
  }

  eatBerry() {
    if ((this.inventory.berry || 0) <= 0) {
      this.addToast('No berries in your satchel.');
      this.sounds.denied();
      return;
    }
    if (this.hunger >= HUNGER_MAX) {
      this.addToast('You are already full.');
      return;
    }
    this.inventory.berry -= 1;
    this.hunger = clamp(this.hunger + BERRY_FOOD, 0, HUNGER_MAX);
    this.sounds.eat();
    this.addToast(`Ate a berry. (+${BERRY_FOOD} hunger)`);
  }

  update(dt) {
    this.time += dt * 1000;
    const pressed = consumePresses(this.input);
    this.sounds.ensure();

    if (pressed.mute) {
      this.sounds.muted = !this.sounds.muted;
      this.addToast(this.sounds.muted ? 'Sound muted.' : 'Sound on.');
    }

    if (this.state === 'title') {
      if (pressed.click || this.input.anyKey) {
        this.state = 'playing';
        this.addToast('Day 1 — gather while the sun is up.');
      }
      return;
    }
    if (this.state === 'dead') {
      if (pressed.restart) {
        this.reset();
        this.state = 'playing';
        this.addToast('A new warden kindles the fire.');
      }
      return;
    }

    // --- the clock ---
    const wasNight = this.isNight;
    this.dayTimeMs += dt * 1000;
    if (this.dayTimeMs >= DAY_LENGTH_MS) {
      this.dayTimeMs -= DAY_LENGTH_MS;
      this.day += 1;
      this.nightSpawned = false;
      this.sounds.dawn();
      this.addToast(`Day ${this.day} dawns. The fire has burned out — build again.`);
      this.campfires = [];
      this.sounds.stopNightDrone();
    }
    this.dayFrac = this.dayTimeMs / DAY_LENGTH_MS;
    this.isNight = this.dayFrac >= NIGHT_START;
    if (this.isNight && !wasNight) {
      this.addToast('Dusk falls. The gloomhounds are coming.');
    }
    if (this.isNight && !this.nightSpawned) {
      this.nightSpawned = true;
      this.spawnNightHounds();
    }

    // --- weather: occasional drifting rain by day, fireflies by night ---
    this.rainTimer -= dt * 1000;
    if (this.rainTimer <= 0) {
      this.rain = this.rng() < 0.4 ? range(this.rng, 4000, 9000) : 0;
      this.rainTimer = range(this.rng, 14000, 26000);
    }
    if (this.rain > 0) this.rain -= dt * 1000;

    // --- movement and gathering ---
    movePlayer(this.player, this.input, dt, this.world);
    const p = this.player;

    if (pressed.gather) {
      const node = nodeAt(this.world, p.x, p.y, PLAYER_REACH + 30);
      if (node) { this.startGather(node); this.sounds.chop(); }
    }
    if (p.gatherTarget) {
      const node = p.gatherTarget;
      const dist = distance(p.x, p.y, node.x, node.y);
      if (node.yieldLeft <= 0 || dist > PLAYER_REACH + node.radius + 40) {
        p.gatherTarget = null;
        p.gatherProgress = 0;
      } else if (!this.shotMode) {
        // In a staged screenshot the gather holds at its set progress, so the
        // bar stays visible; in real play it fills and completes.
        const rate = this.inventory.axe > 0 ? AXE_GATHER_MS : GATHER_MS;
        p.gatherProgress += (dt * 1000) / rate;
        if (p.gatherProgress >= 1) this.finishGather(node);
      }
    }

    if (pressed.click) {
      const wx = this.input.mouseX + this.camera.x;
      const wy = this.input.mouseY + this.camera.y;
      // Crafting buttons eat the click first.
      let handled = false;
      for (const btn of this.craftButtons) {
        if (this.input.mouseX >= btn.x && this.input.mouseX <= btn.x + btn.w
          && this.input.mouseY >= btn.y && this.input.mouseY <= btn.y + btn.h) {
          this.tryCraft(btn.key);
          handled = true;
          break;
        }
      }
      if (!handled) this.swingAt(wx, wy);
    }

    if (pressed.eat) this.eatBerry();
    if (pressed.torch) {
      if ((this.inventory.torch || 0) > 0) {
        p.torchLit = !p.torchLit;
        this.addToast(p.torchLit ? 'Torch lit.' : 'Torch doused — save the ember.');
      } else {
        this.addToast('Craft an Ember Torch first (2 wood + 1 flint).');
        this.sounds.denied();
      }
    }
    if (pressed.fire) this.tryCraft('campfire');

    // --- hunger, health, fire ---
    const drain = this.isNight ? HUNGER_DRAIN_NIGHT_PER_S : HUNGER_DRAIN_PER_S;
    this.hunger = clamp(this.hunger - drain * dt, 0, HUNGER_MAX);
    if (this.hunger <= 0) {
      this.health = clamp(this.health - STARVE_DPS * dt, 0, HEALTH_MAX);
      if (this.health <= 0) {
        this.state = 'dead';
        this.sounds.stopNightDrone();
      }
    }
    if (this.nearCampfire() && this.health < HEALTH_MAX) {
      this.health = clamp(this.health + CAMPFIRE_HEAL_PER_S * dt, 0, HEALTH_MAX);
    }
    for (const fire of this.campfires) updateCampfire(fire, dt);
    this.campfires = this.campfires.filter((f) => f.fuel > 0);

    // --- hounds ---
    for (const hound of this.hounds) updateHound(hound, this, dt);
    this.hounds = this.hounds.filter((h) => !h.dead);

    // --- particles ---
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 30 * dt;
      pt.life -= dt;
      pt.rot += dt * 2;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    // Embers drift up from every fire; leaves drift by day.
    if (this.campfires.length > 0 && this.rng() < dt * 8) {
      const fire = this.campfires[0];
      this.particles.push({
        x: fire.x + range(this.rng, -10, 10), y: fire.y - 8,
        vx: range(this.rng, -8, 8), vy: range(this.rng, -46, -22),
        life: range(this.rng, 0.6, 1.2), maxLife: 1.2,
        size: range(this.rng, 1.5, 3), color: '#ffb13d', shape: 'ember',
        rot: 0,
      });
    }
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);

    // --- camera follows the warden ---
    const targetX = clamp(p.x - VIEW_W / 2, 0, this.world.bounds.w - VIEW_W);
    const targetY = clamp(p.y - VIEW_H / 2, 0, this.world.bounds.h - VIEW_H);
    this.camera.x = lerp(this.camera.x, targetX, 1 - Math.pow(0.001, dt));
    this.camera.y = lerp(this.camera.y, targetY, 1 - Math.pow(0.001, dt));
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    if (this.state === 'title') {
      drawGround(ctx, this, { x: this.world.hearth.x - VIEW_W / 2, y: this.world.hearth.y - VIEW_H / 2 }, this.time);
      drawNodes(ctx, this, { x: this.world.hearth.x - VIEW_W / 2, y: this.world.hearth.y - VIEW_H / 2 }, this.time);
      drawTitle(ctx, this);
      return;
    }
    drawGround(ctx, this, this.camera, this.time);
    drawNodes(ctx, this, this.camera, this.time);
    drawCampfires(ctx, this, this.camera, this.time);
    drawHounds(ctx, this, this.camera, this.time);
    drawPlayer(ctx, this, this.camera, this.time);
    drawParticles(ctx, this, this.camera);
    drawNightVeil(ctx, this, this.time);
    if (this.state === 'playing') drawHud(ctx, this);
    if (this.state === 'dead') drawGameOver(ctx, this);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0.016);
    this.lastTime = now;
    try {
      this.update(dt);
      this.draw();
    } catch (err) {
      // One bad frame must never freeze the whole game: report it and keep going.
      console.error('Ember Hollow frame error:', err);
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => {
      this.lastTime = t;
      this.frame(t);
    });
  }
}

const canvas = document.getElementById('game');
const game = new EmberHollowGame(canvas);
window.__emberHollow = game;
game.start();
