import { describe, expect, it } from 'vitest';
import { CrumbleState, dynamicShelves, shelfVelocity, supportedBy } from '../src/levels/dynamicPlatformModel';
import { overlaps, regionalPlatforms } from '../src/levels/regional';

describe('optional expedition ledges', () => {
  it('leaves the opening and final arena untouched, teaching movers before crumble', () => {
    for (let variant = 0; variant < 3; variant++) {
      for (const level of [1, 2, 3, 4, 11]) expect(dynamicShelves(level, variant)).toEqual([]);
      for (const level of [5, 6]) expect(dynamicShelves(level, variant).map((s) => s.kind)).toEqual(['moving']);
      for (const level of [7, 8, 9, 10]) {
        expect(dynamicShelves(level, variant).map((s) => s.kind)).toEqual(['moving', 'crumbling']);
      }
    }
  });

  it('has a safe fixed floor below, with no collision with original geometry along the sweep', () => {
    for (let level = 5; level <= 10; level++) for (let variant = 0; variant < 3; variant++) {
      const terrain = regionalPlatforms(level, variant);
      for (const shelf of dynamicShelves(level, variant)) {
        const d = shelf.kind === 'moving' ? shelf.amplitude : 0;
        const center = shelf.x + Math.floor(shelf.width / 2);
        expect(terrain.some((island) =>
          island.height >= 50 && center - d >= island.x + 14 && center + d <= island.x + island.width - 14
          && island.y - shelf.y >= 70 && island.y - shelf.y <= 172,
        ), `${level}:${variant}/${shelf.kind}`).toBe(true);
        expect(terrain.some((p) => overlaps(p, { ...shelf, x: shelf.x - d, width: shelf.width + 2 * d }))).toBe(false);
      }
    }
  });

  it('moves smoothly, turns back, and stays close to the designed route across several cycles', () => {
    const shelf = dynamicShelves(10, 0).find((s) => s.kind === 'moving')!;
    const start = shelf.x + shelf.width / 2;
    let x = start;
    let goingLeft = false;
    for (let now = 0; now < shelf.period * 5; now += 1000 / 60) {
      const velocity = shelfVelocity(shelf, now, x);
      goingLeft ||= velocity < 0;
      x += velocity / 60;
      expect(Math.abs(x - start)).toBeLessThan(shelf.amplitude + 3);
    }
    expect(goingLeft).toBe(true);
  });

  it('only treats a grounded player as supported inside the current shelf footprint', () => {
    const shelf = { x: 70, y: 120, width: 90, height: 16 };
    expect(supportedBy({ x: 88, y: 80, width: 20, height: 40 }, shelf)).toBe(true);
    expect(supportedBy({ x: 44, y: 80, width: 20, height: 40 }, shelf)).toBe(false);
    expect(supportedBy({ x: 88, y: 110, width: 20, height: 40 }, shelf)).toBe(false);
  });

  it('does not rearm the crumble warning on repeat contact and respawns only when clear', () => {
    const s = new CrumbleState(800, 2200);
    expect(s.update(500, false)).toBe('intact');
    s.land(1000);
    s.land(1700);
    expect(s.update(1799, true)).toBe('warning');
    expect(s.update(1800, true)).toBe('gone');
    expect(s.update(3999, false)).toBe('gone');
    expect(s.update(4000, true)).toBe('gone');
    expect(s.update(4016, false)).toBe('intact');
    s.land(5000);
    expect(s.update(5000, false)).toBe('warning');
  });
});
