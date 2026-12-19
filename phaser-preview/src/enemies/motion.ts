import type { EnemySpawn, Difficulty } from './roster';
import type { Platform } from '../levels/level1';
import { overlaps } from '../levels/regional';
export interface EnemyMotion {
  x: number;
  y: number;
  dir: number;
  alert: boolean;
  entering: boolean;
}
export function initialMotion(q: EnemySpawn): EnemyMotion {
  return { x: q.x, y: q.y, dir: q.phase % 2 < 1 ? 1 : -1, alert: false, entering: false };
}
export function respawnDelay(level: number) {
  return Math.max(2400, 6500 - level * 350);
}
export function advanceEnemy(
  q: EnemySpawn,
  m: EnemyMotion,
  player: { x: number; y: number },
  platforms: Platform[],
  level: number,
  d: Difficulty,
  now: number,
  delta: number,
  slow = 0,
): EnemyMotion {
  const region = Math.min(5, Math.max(0, Math.floor((level - 1) / 2))),
    step = (Math.min(50, Math.max(0, delta)) * 60) / 1000,
    mult = { facil: 0.6, normal: 0.8, dificil: 1 }[d] * (1 + 0.045 * Math.max(0, level - 1));
  const movement = (speed: number) => Math.max(mult, speed * mult - Math.min(2, Math.max(0, slow))) * step;
  const clear = (x: number, y: number) =>
    !platforms.some((p) =>
      overlaps(p, { x: x - q.width / 2, y: y - q.height / 2, width: q.width, height: q.height }),
    );
  let { x, y, dir, entering } = m;
  let alert = false;
  if (q.kind === 'sine') {
    const speed = movement(2.5 * [0.9, 1, 1.05, 1, 1.18, 1.12][region]),
      nx = x + dir * speed;
    const margin = Math.min(q.left, 1024 - q.right);
    if (entering) {
      // A returning flyer must not pass through a platform near the screen edge.
      if (clear(nx, y)) x = nx;
      else {
        const choices = Array.from(
          { length: 31 },
          (_, i) => y + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 4,
        ).filter((v) => v >= q.height / 2 && v <= 670 - q.height / 2 && clear(x, v) && clear(nx, v));
        if (choices.length) y = choices[0];
      }
      if (x >= margin && x <= 1024 - margin) entering = false;
    } else if (nx < margin || nx > 1024 - margin || !clear(nx, y)) {
      dir = -dir;
    } else {
      x = nx;
    }
    const ny =
      q.y +
      Math.sin(now * [0.003, 0.0024, 0.004, 0.0028, 0.0042, 0.0034][region] + q.phase) *
        [30, 42, 26, 38, 22, 32][region];
    if (!entering && clear(x, ny)) y = ny;
  } else {
    const ground = q.kind === 'ground_chaser',
      chaser = ground || q.kind === 'chaser',
      dx = player.x - x;
    alert =
      chaser &&
      d === 'dificil' &&
      Math.abs(dx) <= 380 * [0.8, 0.9, 1, 0.9, 1.1, 1.2][region] &&
      Math.abs(player.y - y) <= (ground ? 160 : 200);
    if (alert && Math.abs(dx) >= 6) dir = Math.sign(dx);
    const speed = movement(alert ? (ground ? 2.8 : 3.4) : q.kind === 'chaser' ? 1.5 : 2);
    const nx = Math.max(q.left, Math.min(q.right, x + (alert && Math.abs(dx) < 6 ? 0 : dir * speed)));
    if (clear(nx, y)) {
      x = nx;
    } else if (!alert) dir = -dir;
    if (!alert) {
      if (x <= q.left) dir = 1;
      else if (x >= q.right) dir = -1;
    }
    if (!ground) {
      const ny = q.y - (1 + Math.sin(now / 350 + q.phase)) * 3;
      if (clear(x, ny)) y = ny;
    }
  }
  return { x, y, dir, alert, entering };
}
