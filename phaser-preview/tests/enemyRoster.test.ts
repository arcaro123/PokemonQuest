import { it, expect } from 'vitest';
import { enemySpawns, enemyCount } from '../src/enemies/roster';
import { regionalPlatforms } from '../src/levels/regional';
it('scales encounter counts independently of the number of platforms', () => {
  expect(enemyCount(1, 'facil')).toBe(1);
  expect(enemyCount(1, 'normal')).toBe(2);
  expect(enemyCount(1, 'dificil')).toBe(3);
  for (let l = 1; l <= 10; l++) {
    const a = enemySpawns(l, regionalPlatforms(l), 'normal');
    expect(a.every((e) => e.hp >= 1 && e.x >= e.left && e.x <= e.right)).toBe(true);
    expect(a.some((e) => e.kind === 'ground_chaser')).toBe(l >= 4 && l <= 6);
  }
});
