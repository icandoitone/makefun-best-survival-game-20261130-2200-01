// Ember Hollow — the satchel and the workbench. The inventory is a small set of
// counts; recipes turn one resource into the answer to a danger: a torch buys
// light, an axe buys faster gathering, a campfire buys a safe circle, a roast
// meal buys back hunger. Every craft spends something to save something else.
import { RECIPES, RESOURCE_NAMES } from './config.js';

export function makeInventory() {
  return { wood: 0, stone: 0, flint: 0, berry: 0, torch: 0, axe: 0, meal: 0 };
}

export function addItem(inventory, kind, amount) {
  inventory[kind] = (inventory[kind] || 0) + amount;
}

export function recipeCostText(recipe) {
  return recipe.cost
    .map(([kind, amount]) => `${amount} ${RESOURCE_NAMES[kind]}`)
    .join(' + ');
}

export function canCraft(inventory, recipeKey, nearFire) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return { ok: false, why: 'No such recipe.' };
  if (recipe.needsFire && !nearFire) return { ok: false, why: 'Cook it at a campfire.' };
  if (recipeKey === 'campfire' && inventory.campfireBuilt) return { ok: false, why: 'Your fire already burns.' };
  for (const [kind, amount] of recipe.cost) {
    if ((inventory[kind] || 0) < amount) {
      return { ok: false, why: `Need ${amount} ${RESOURCE_NAMES[kind]}.` };
    }
  }
  return { ok: true };
}

export function craft(inventory, recipeKey, nearFire) {
  const check = canCraft(inventory, recipeKey, nearFire);
  if (!check.ok) return check;
  const recipe = RECIPES[recipeKey];
  for (const [kind, amount] of recipe.cost) inventory[kind] -= amount;
  if (recipeKey === 'campfire') {
    inventory.campfireBuilt = true;
  } else {
    addItem(inventory, recipeKey, 1);
  }
  return { ok: true, name: recipe.name };
}

// What a gathered node drops into the satchel.
export function nodeDrop(kind, hasAxe) {
  if (kind === 'pine') return { kind: 'wood', amount: hasAxe ? 2 : 1 };
  if (kind === 'boulder') return { kind: 'stone', amount: 1 };
  if (kind === 'bush') return { kind: 'berry', amount: hasAxe ? 2 : 1 };
  if (kind === 'flint') return { kind: 'flint', amount: 1 };
  return { kind: 'wood', amount: 1 };
}
