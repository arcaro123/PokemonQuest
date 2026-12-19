import { it, expect } from 'vitest';
import { advanceEnemy, initialMotion, respawnDelay } from '../src/enemies/motion';
import type { EnemySpawn } from '../src/enemies/roster';
const q: EnemySpawn = {
  kind: 'ground_chaser',
  x: 200,
  y: 628,
  width: 84,
  height: 84,
  hp: 4,
  left: 42,
  right: 350,
  phase: 0,
};
it('chases only on hard, stays within floor bounds', () => {
  let m = initialMotion(q);
  const target = { x: 100, y: 628 };
  expect(advanceEnemy(q, m, target, [], 4, 'normal', 0, 16).alert).toBe(false);
  expect(advanceEnemy(q, m, target, [], 4, 'dificil', 0, 16).x).toBeLessThan(200);
  for (let i = 0; i < 1000; i++) m = advanceEnemy(q, m, { x: 900, y: 628 }, [], 4, 'dificil', i * 16, 16);
  expect(m.x).toBeGreaterThanOrEqual(q.left);
  expect(m.x).toBeLessThanOrEqual(q.right);
});
it('reverses flying enemies before platform collisions', () => {
  const f = { ...q, kind: 'sine' as const, left: 15, right: 1009, x: 100, y: 300, width: 30, height: 30 };
  const m = advanceEnemy(
    f,
    initialMotion(f),
    { x: 0, y: 0 },
    [{ x: 116, y: 200, width: 60, height: 200 }],
    1,
    'dificil',
    0,
    16.67,
  );
  expect(m.dir).toBe(-1);
  expect(m.x).toBe(100);
});
it('scales respawn delays', () => {
  expect(respawnDelay(1)).toBe(6150);
  expect(respawnDelay(20)).toBe(2400);
});
it('returning flyers enter from either edge without teleporting', () => {
  const f = { ...q, kind: 'sine' as const, left: 15, right: 1009, y: 300, width: 30, height: 30 };
  for (const dir of [-1, 1]) {
    let m = { x: dir > 0 ? -15 : 1039, y: 300, dir, alert: false, entering: true };
    for (let i = 0; i < 60; i++) m = advanceEnemy(f, m, { x: 500, y: 630 }, [], 1, 'normal', i * 16, 16);
    expect(m.entering).toBe(false);
    expect(m.x).toBeGreaterThanOrEqual(15);
    expect(m.x).toBeLessThanOrEqual(1009);
  }
});
it('returning flyers avoid obstacles at screen edge', () => {
  const f = { ...q, kind: 'sine' as const, left: 15, right: 1009, y: 300, width: 30, height: 30 };
  let m = { x: -15, y: 300, dir: 1, alert: false, entering: true };
  const walls = [{ x: 0, y: 280, width: 60, height: 40 }];
  for (let i = 0; i < 100; i++) {
    m = advanceEnemy(f, m, { x: 500, y: 630 }, walls, 1, 'normal', i * 16, 16);
    expect(!(m.x + 15 > 0 && m.x - 15 < 60 && m.y + 15 > 280 && m.y - 15 < 320)).toBe(true);
  }
  expect(m.entering).toBe(false);
});
it('hard and higher levels increase patrol speed', () => {
  const m = initialMotion(q),
    far = { x: 900, y: 628 };
  expect(advanceEnemy(q, m, far, [], 4, 'dificil', 0, 16).x).toBeGreaterThan(
    advanceEnemy(q, m, far, [], 4, 'facil', 0, 16).x,
  );
  expect(advanceEnemy(q, m, far, [], 10, 'normal', 0, 16).x).toBeGreaterThan(
    advanceEnemy(q, m, far, [], 1, 'normal', 0, 16).x,
  );
});
