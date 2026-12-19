import type { Platform } from './level1';
import { layout } from './layouts';
export const HUD_RESERVED: Platform[] = [
  { x: 0, y: 0, width: 310, height: 270 },
  { x: 754, y: 0, width: 270, height: 145 },
  { x: 310, y: 0, width: 444, height: 100 },
];
export const overlaps = (a: Platform, b: Platform) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
export function regionalPlatforms(level: number, variant = 1): Platform[] {
  if (level > 10) throw new RangeError('Unsupported regional level');
  return layout(level, variant);
}
export function exitFor(platforms: Platform[], _playerX: number) {
  const last = platforms.find((p) => p.height >= 50 && p.x + p.width === 1024);
  return last ? { x: 924, y: last.y - 76, width: 48, height: 76 } : null;
}

export function collectibles(
  platforms: Platform[],
  enemies: Platform[] = [],
  rng: () => number = Math.random,
) {
  // Retain the teaching route across the three broad platforms of 1B.
  if (platforms.length === 4 && platforms[1].x === 195) {
    return [
      [51, 638],
      [241, 508],
      [enemies.length > 2 ? 378 : 326, 508],
      [499, 418],
      [658, 418],
      [751, 508],
      [840, 508],
      [820, 638],
    ].map(([x, y]) => ({ x, y }));
  }
  const exit = exitFor(platforms, 120)!;
  const blocked = [
    ...HUD_RESERVED,
    ...platforms,
    ...enemies,
    { x: exit.x - 30, y: exit.y - 46, width: 106, height: 122 },
    { x: 68, y: 575, width: 104, height: 100 },
  ];
  const groups = platforms
    .map((p) => {
      const candidates: Platform[] = [];
      const center = p.x + Math.floor(p.width / 2);
      // Prefer a supported pickup, then a short hop over a guarded ledge.
      for (const lift of [32, 96, 132, 164]) {
        for (let x = p.x + 26; x <= p.x + p.width - 26; x += 8) {
          const ball = { x: x - 20, y: p.y - lift - 20, width: 40, height: 40 };
          if (ball.y >= 0 && !blocked.some((z) => overlaps(z, ball))) candidates.push(ball);
        }
      }
      const bias = (rng() - 0.5) * p.width * 0.4;
      candidates.sort(
        (a, b) => b.y - a.y || Math.abs(a.x + 20 - center - bias) - Math.abs(b.x + 20 - center - bias),
      );
      return { p, candidates };
    })
    .sort((a, b) => a.p.y - b.p.y);
  const balls: Platform[] = [];
  for (const spacing of [82, 62, 46]) {
    for (let n = 0; n < 8; n++) {
      let added = false;
      for (const { candidates } of groups) {
        const b = candidates.find((b) =>
          balls.every((q) => (q.x - b.x) ** 2 + (q.y - b.y) ** 2 >= spacing ** 2),
        );
        if (!b) continue;
        balls.push(b);
        added = true;
        if (balls.length === 8) return balls.map((b) => ({ x: b.x + 20, y: b.y + 20 }));
      }
      if (!added) break;
    }
  }
  throw new Error('Insufficient space for pickups');
}
