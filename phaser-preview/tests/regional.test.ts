import { it, expect } from 'vitest';
import { regionalPlatforms, collectibles, exitFor, HUD_RESERVED, overlaps } from '../src/levels/regional';
import { layout } from '../src/levels/layouts';
import { enemySpawns, enemyCount } from '../src/enemies/roster';
it('gives each level three distinct routes, with progressively shorter ledges and wider gaps', () => {
  for (let l = 1; l <= 11; l++) {
    const paths = [0, 1, 2].map((v) => layout(l, v));
    expect(new Set(paths.map((p) => JSON.stringify(p.map((q) => q.y)))).size).toBe(3);
    for (const platforms of paths) {
      const floors = platforms.filter((p) => p.height >= 50);
      expect(floors[0].x).toBe(0);
      expect(floors.at(-1)!.x + floors.at(-1)!.width).toBe(1024);
      const holes = floors.filter((p, i) => i > 0 && p.x > floors[i - 1].x + floors[i - 1].width);
      if (l >= 3 && l <= 10) expect(holes.length).toBeGreaterThanOrEqual(l >= 7 ? 2 : 1);
      const ledges = platforms.filter((p) => p.height < 50);
      if (l >= 9 && l <= 10) expect(ledges.every((p) => p.width <= 120)).toBe(true);
    }
  }
});
it('provides eight pickups, clear exit and the requested enemy count across the 90 regional encounters', () => {
  for (let l = 1; l <= 10; l++)
    for (let v = 0; v < 3; v++)
      for (const d of ['facil', 'normal', 'dificil'] as const) {
        const platforms = regionalPlatforms(l, v),
          exit = exitFor(platforms, 120)!;
        const spawns = enemySpawns(l, platforms, d);
        const enemies = spawns.map((e) => ({
          x: e.x - e.width / 2,
          y: e.y - e.height / 2,
          width: e.width,
          height: e.height,
        }));
        const label = [l, v, d].join('/');
        expect.soft(spawns.length, label).toBe(enemyCount(l, d));
        expect
          .soft(
            spawns.some((e) => e.kind === 'ground_chaser'),
            label,
          )
          .toBe(l >= 4 && l <= 6);
        const balls = collectibles(platforms, enemies, () => 0.5);
        expect(balls).toHaveLength(8);
        const boxes = balls.map((b) => ({ x: b.x - 20, y: b.y - 20, width: 40, height: 40 }));
        for (const b of boxes) {
          expect
            .soft(
              [...platforms, ...HUD_RESERVED, exit, ...enemies, ...boxes].some(
                (z) => z !== b && overlaps(b, z),
              ),
              label + JSON.stringify(b),
            )
            .toBe(false);
          expect(
            platforms.some(
              (p) => p.x <= b.x + 20 && p.x + p.width >= b.x + 20 && p.y >= b.y + 40 && p.y <= b.y + 185,
            ),
          ).toBe(true);
        }
      }
});
