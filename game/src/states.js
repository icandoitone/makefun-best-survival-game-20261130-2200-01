// Ember Hollow — staged states for the maker's own screenshots. A `?shot=`
// query on the page sets the game up at a chosen moment (midday gathering,
// night with the hounds, a campfire built at dusk) using only the game's own
// update and draw code, so every screenshot is a real render of the game
// running. Nothing here ships a fake image; it only starts the clock, the
// satchel and the creatures at a photogenic moment.
import { DAY_LENGTH_MS, NIGHT_START } from './config.js';
import { makeHound, makeCampfire } from './entities.js';

export function applyShotStaging(game, shot) {
  game.state = 'playing';
  game.shotMode = shot;
  const player = game.player;
  if (shot === 'day') {
    game.dayFrac = 0.25;
    game.day = 1;
    game.inventory.wood = 4;
    game.inventory.stone = 2;
    game.inventory.berry = 3;
    const pine = game.world.nodes.find((n) => n.kind === 'pine');
    if (pine) {
      player.x = pine.x - 70;
      player.y = pine.y + 40;
      player.gatherTarget = pine;
      player.gatherProgress = 0.55;
    }
    game.addToast('Chopping a pine — 2 wood per swing with an axe.');
  } else if (shot === 'night') {
    game.dayFrac = 0.8;
    game.day = 1;
    game.inventory.wood = 6;
    game.inventory.stone = 4;
    game.inventory.flint = 2;
    game.inventory.torch = 1;
    player.torchLit = true;
    player.x = game.world.hearth.x + 60;
    player.y = game.world.hearth.y + 30;
    game.campfires.push(makeCampfire(game.world.hearth.x, game.world.hearth.y));
    const spots = [
      [game.world.hearth.x - 260, game.world.hearth.y - 60],
      [game.world.hearth.x + 300, game.world.hearth.y - 120],
      [game.world.hearth.x - 180, game.world.hearth.y + 220],
    ];
    for (const [x, y] of spots) game.hounds.push(makeHound(x, y));
    game.addToast('Night falls — the gloomhounds stir. Stay in the light!');
  } else if (shot === 'craft') {
    game.dayFrac = 0.58;
    game.day = 2;
    game.inventory.wood = 9;
    game.inventory.stone = 6;
    game.inventory.flint = 3;
    game.inventory.berry = 5;
    game.inventory.torch = 1;
    game.inventory.axe = 1;
    player.x = game.world.hearth.x + 80;
    player.y = game.world.hearth.y + 50;
    game.campfires.push(makeCampfire(game.world.hearth.x, game.world.hearth.y));
    game.addToast('Campfire built. Roast berries at the fire to eat well.');
  } else if (shot === 'cover') {
    game.dayFrac = 0.6;
    game.day = 2;
    game.inventory.wood = 12;
    game.inventory.stone = 7;
    game.inventory.flint = 3;
    game.inventory.berry = 6;
    game.inventory.torch = 1;
    game.inventory.axe = 1;
    game.inventory.meal = 1;
    player.torchLit = true;
    player.x = game.world.hearth.x + 90;
    player.y = game.world.hearth.y + 60;
    game.campfires.push(makeCampfire(game.world.hearth.x, game.world.hearth.y));
    game.hounds.push(makeHound(game.world.hearth.x + 320, game.world.hearth.y - 90));
    game.hounds.push(makeHound(game.world.hearth.x - 300, game.world.hearth.y + 140));
    game.houndsDrivenOff = 2;
    game.gatheredTotal = 23;
    game.builtTotal = 3;
    game.health = 86;
    game.hunger = 72;
    game.addToast('Dusk in Ember Hollow — the fire is lit, the hounds are circling.');
  }
  // The clock owns dayFrac: point it at the staged moment or the next frame
  // would drag the scene back to morning.
  game.dayTimeMs = game.dayFrac * DAY_LENGTH_MS;
  game.isNight = game.dayFrac >= NIGHT_START;
}
