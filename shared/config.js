export const CONFIG = {
  PORT: process.env.PORT || 3000,
  TICK_MS: 50,
  PLAYER_HEIGHT: 1.8,
  PLAYER_RADIUS: 0.34,
  GRAVITY: 24,
  JUMP_FORCE: 9.2,
  MOVE_SPEED: 6.6,
  SPRINT_SPEED: 9.6,
  MAX_HP: 100,
  RESPAWN_Y: 18,
  WORLD_SIZE: 42,
  BR_PEACE_SECONDS: 600,
  BR_ARENA_RADIUS: 55,
  BLOCKS: { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, WOOD: 4, LEAF: 5, SAND: 6, CRYSTAL: 7, DARK: 8, PARKOUR: 9, GOAL: 10 },
  KITS: {
    warrior: { name: 'Warrior', hp: 120, armor: 10, items: ['iron_sword','axe','heal_small','heal_small','blocks_wood'], speedBonus: 0 },
    archer: { name: 'Archer', hp: 90, armor: 3, items: ['bow','bow','heal_small','speed_potion','blocks_wood'], speedBonus: 0.5 },
    tank: { name: 'Tank', hp: 150, armor: 22, items: ['stone_hammer','shield','heal_big','blocks_stone'], speedBonus: -0.8 },
    rogue: { name: 'Rogue', hp: 85, armor: 2, items: ['dagger','bow','heal_small','speed_potion','speed_potion'], speedBonus: 1.1 },
    medic: { name: 'Medic', hp: 100, armor: 5, items: ['wood_sword','heal_big','heal_big','heal_small','blocks_wood'], speedBonus: 0.2 },
    demolisher: { name: 'Demolisher', hp: 105, armor: 7, items: ['axe','bomb','bomb','heal_small','blocks_stone'], speedBonus: -0.2 }
  },
  ITEMS: {
    fist: { name: 'Fist', type: 'melee', damage: 8, range: 2, cooldown: 350 },
    wood_sword: { name: 'Wood Sword', type: 'melee', damage: 18, range: 3, cooldown: 520 },
    iron_sword: { name: 'Iron Sword', type: 'melee', damage: 28, range: 3.2, cooldown: 560 },
    dagger: { name: 'Dagger', type: 'melee', damage: 14, range: 2.35, cooldown: 230 },
    axe: { name: 'Axe', type: 'melee', damage: 34, range: 2.8, cooldown: 790 },
    stone_hammer: { name: 'Stone Hammer', type: 'melee', damage: 42, range: 2.7, cooldown: 1050 },
    bow: { name: 'Bow', type: 'ranged', damage: 27, speed: 32, cooldown: 760 },
    shield: { name: 'Shield', type: 'shield', damage: 5, range: 2, cooldown: 400 },
    bomb: { name: 'Bomb', type: 'bomb', damage: 45, speed: 18, cooldown: 1300 },
    heal_small: { name: 'Small Heal', type: 'heal', amount: 25, cooldown: 800 },
    heal_big: { name: 'Big Heal', type: 'heal', amount: 55, cooldown: 1300 },
    speed_potion: { name: 'Speed Potion', type: 'buff', speed: 3, seconds: 8, cooldown: 1200 },
    blocks_wood: { name: 'Wood Blocks', type: 'block', block: 4, count: 24, cooldown: 180 },
    blocks_stone: { name: 'Stone Blocks', type: 'block', block: 3, count: 32, cooldown: 180 },
    blocks_crystal: { name: 'Crystal Blocks', type: 'block', block: 7, count: 18, cooldown: 180 }
  },
  CRAFTS: {
    iron_sword: { stone: 5, wood: 2 },
    bow: { wood: 4, crystal: 1 },
    heal_big: { leaf: 6, crystal: 2 },
    bomb: { stone: 4, crystal: 3 },
    blocks_stone: { stone: 8 },
    blocks_crystal: { crystal: 4 }
  }
};
