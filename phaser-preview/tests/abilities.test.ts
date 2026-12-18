import { it, expect } from 'vitest';
import { abilities } from '../src/player/abilities';
import { emptySave, purchase, upgrades, LevelRewards } from '../src/save/profile';
import { advanceEnemy, initialMotion } from '../src/enemies/motion';
import type { CharacterName } from '../src/combat/attacks';

it('applies each upgrade after purchase to the selected character only', () => {
  const save = emptySave();
  save.points = 10000;
  for (const name of Object.keys(upgrades) as CharacterName[]) {
    expect(abilities(save, name)).toEqual(abilities(null, name));
    for (const item of upgrades[name]) {
      for (const cost of item.costs) {
        const values = () => ({
          ...abilities(save, name),
          reward: new LevelRewards().collect(save, 1, name, 0),
        });
        const prev = values();
        const balance = save.points;
        expect(purchase(save, name, item.id)).toBe(true);
        expect(save.points).toBe(balance - cost);
        expect(values()).not.toEqual(prev);
      }
    }
  }
  expect(abilities(save, 'Pikachu')).toMatchObject({ lives: 2, bounce: -1080, jumps: 3, special: 3 });
  expect(abilities(save, 'Jolteon')).toMatchObject({
    speed: 540,
    maxFall: 420,
    hitbox: 22,
    magnet: 45,
    special: 3,
  });
  expect(abilities(save, 'Flareon')).toMatchObject({
    jump: -1020,
    airJump: -900,
    bossBonus: 2,
    slow: 2,
    special: 3,
  });
  expect(abilities(save, 'Vaporeon')).toMatchObject({
    maxFall: 420,
    airJump: -900,
    lives: 2,
    magnet: 45,
    special: 3,
  });
  expect(abilities(save, 'Leafeon')).toMatchObject({
    speed: 540,
    jumps: 3,
    hitbox: 22,
    special: 3,
  });
  expect(new LevelRewards().collect(save, 1, 'Leafeon', 0)).toBe(3);
  expect(abilities(save, 'Umbreon')).toMatchObject({
    hitbox: 22,
    jump: -1020,
    slow: 2,
    bossBonus: 2,
    special: 3,
  });
});

it('slowing enemies never reverses them or stops patrols', () => {
  const enemy = {
    kind: 'sine' as const,
    x: 100,
    y: 300,
    width: 30,
    height: 30,
    hp: 3,
    left: 15,
    right: 1009,
    phase: 0,
  };
  const move = (slow: number) =>
    advanceEnemy(enemy, initialMotion(enemy), { x: 0, y: 0 }, [], 10, 'dificil', 0, 1000 / 60, slow);
  expect(move(0).x).toBeGreaterThan(move(1).x);
  expect(move(1).x).toBeGreaterThan(move(2).x);
  expect(move(2).x).toBeGreaterThan(enemy.x);
  expect(move(2).y).toBe(move(0).y);
});
