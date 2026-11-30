// Ember Hollow — tuning constants. One place for every number the game balances on,
// so a balance change never means hunting through the update or draw code.
export const VIEW_W = 1280;
export const VIEW_H = 800;

export const WORLD_W = 2600;
export const WORLD_H = 1800;

export const DAY_LENGTH_MS = 75000; // a full day: 50 s of daylight, 25 s of night
export const NIGHT_START = 0.66; // fraction of the day when dusk falls

export const PLAYER_SPEED = 215; // px per second
export const PLAYER_RADIUS = 16;
export const PLAYER_REACH = 92; // how far a click or a gather can reach
export const GATHER_MS = 650; // base time to finish one gather
export const AXE_GATHER_MS = 340;
export const AXE_BONUS_WOOD = 1;

export const HUNGER_MAX = 100;
export const HEALTH_MAX = 100;
export const HUNGER_DRAIN_PER_S = 0.55;
export const HUNGER_DRAIN_NIGHT_PER_S = 0.95;
export const STARVE_DPS = 4;
export const BERRY_FOOD = 14;
export const MEAL_FOOD = 45;
export const CAMPFIRE_HEAL_PER_S = 2.5;

export const HOUND_SPEED = 132;
export const HOUND_HP = 3;
export const HOUND_DAMAGE = 9;
export const HOUND_ATTACK_MS = 900;
export const HOUND_SPAWN_NIGHT = 3; // hounds that rise on the first night
export const HOUND_SPAWN_PER_NIGHT = 2;

export const TORCH_LIGHT = 260;
export const CAMPFIRE_LIGHT = 330;
export const PLAYER_LIGHT = 120;

export const CAMPFIRE_FUEL_S = 100; // a campfire burns out after this many seconds
export const WORLD_SEED = 20261130;

// Costs are [resource, amount] pairs, read by the crafting panel and the recipes.
export const RECIPES = {
  torch: { name: 'Ember Torch', cost: [['wood', 2], ['flint', 1]], verb: 'Craft' },
  axe: { name: 'Stone Axe', cost: [['wood', 3], ['stone', 2]], verb: 'Craft' },
  campfire: { name: 'Campfire', cost: [['wood', 5], ['stone', 3]], verb: 'Build' },
  meal: { name: 'Roast Berries', cost: [['berry', 2]], verb: 'Cook', needsFire: true },
};

export const RESOURCE_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  flint: 'Flint',
  berry: 'Berry',
};
