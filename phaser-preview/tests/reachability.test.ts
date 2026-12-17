import { expect, it } from 'vitest';
import { FPS, WIDTH } from '../src/core/config';
import type { Platform } from '../src/levels/level1';
import { regionalPlatforms } from '../src/levels/regional';
import { abilities } from '../src/player/abilities';

const player = abilities(null, 'Pikachu');
const step = player.speed / FPS;
const radius = player.hitbox / 2;
// Mirror the Arcade world and Down + Space settings in game.ts and PrototypeScene.
const gravity = 2160;
const dropSpeed = 160;
const dropSeconds = 0.24;
const spawnX = 120;

function supported(x: number, p: Platform) {
  return x - radius >= p.x && x + radius <= p.x + p.width;
}

type Move = 'jump' | 'double' | 'drop';

// Trace a held direction to the first one-way landing. Count only jumps that
// leave room for both feet. Ignore enemies and hazards in this geometry test.
function landing(platforms: Platform[], x: number, feet: number, dx: number, move: Move) {
  let vy = move === 'drop' ? dropSpeed : player.jump;
  let airJumpReady = move === 'double';
  for (let frame = 0; frame < FPS * 2; frame++) {
    if (airJumpReady && vy >= 0) {
      vy = player.airJump;
      airJumpReady = false;
    }
    const previous = feet;
    vy = Math.min(vy, player.maxFall) + gravity / FPS;
    feet += vy / FPS;
    x += dx;
    if (x < radius || x > WIDTH - radius || feet < player.hitbox || feet >= 700) return;
    if (vy < 0) continue;
    const floor = platforms.find((p) => {
      if (move === 'drop' && frame / FPS < dropSeconds && p.y < 670) return false;
      return previous <= p.y + 8 && feet > p.y && x + radius > p.x && x - radius < p.x + p.width;
    });
    if (floor) return previous <= floor.y && supported(x, floor) ? floor : undefined;
  }
}

function neighbours(platforms: Platform[], from: Platform) {
  const edges = new Set<Platform>();
  // Walking along a platform reaches any takeoff position on the spawn grid.
  for (let x = spawnX % step; x < WIDTH; x += step) {
    if (!supported(x, from)) continue;
    for (const dx of [-step, 0, step]) {
      for (const move of ['jump', 'double', 'drop'] as const) {
        if (move === 'double' && player.jumps < 2) continue;
        if (move === 'drop' && (from.y === 670 || dx !== 0)) continue;
        const to = landing(platforms, x, from.y, dx, move);
        if (to) edges.add(to);
      }
    }
  }
  return edges;
}

it('allows a round trip from spawn to every ledge without upgrades in all 30 layouts', () => {
  for (let level = 1; level <= 10; level++) {
    for (let variant = 0; variant < 3; variant++) {
      const platforms = regionalPlatforms(level, variant);
      const label = `level ${level}, variant ${variant}`;
      const spawn = platforms.find((p) => p.y === 670 && supported(spawnX, p));
      expect(spawn, label).toBeDefined();
      const jumps = new Map(platforms.map((p) => [p, neighbours(platforms, p)]));
      // Reachability in both directions lets the player visit ledges in any order.
      for (const start of platforms) {
        const seen = new Set([start]);
        for (const p of seen) {
          for (const next of jumps.get(p)!) seen.add(next);
        }
        expect(
          platforms.filter((p) => !seen.has(p)),
          `${label} from (${start.x}, ${start.y})`,
        ).toEqual([]);
      }
    }
  }
});
