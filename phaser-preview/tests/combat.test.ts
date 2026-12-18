import { describe, it, expect } from 'vitest';
import { attackFrames } from '../src/combat/attackArt';
import { attackOrigin, basic, special } from '../src/combat/attacks';
describe('legacy attack parameters', () => {
  it('retains Pikachu basic velocity and lifetime', () => {
    expect(basic('Pikachu')).toMatchObject({ speed: 780, lifeMs: 750, cooldown: 800, width: 28, height: 18 });
  });
  it('keeps special locked without upgrades', () => {
    expect(special('Pikachu', 0)).toBeNull();
  });
  it('matches maximum electric ability', () => {
    expect(special('Pikachu', 3)).toMatchObject({
      width: 340,
      damage: 3,
      follow: true,
      pierce: true,
      cooldown: 1200,
    });
  });
  it('preserves fire splash and plasma piercing', () => {
    expect(special('Flareon', 3)?.splash).toBe(110);
    expect(special('Jolteon', 2)?.pierce).toBe(true);
  });
});

describe('elemental attacks', () => {
  it.each([
    ['Vaporeon', 'bubble', 'wave'],
    ['Leafeon', 'leaf', 'razor'],
    ['Umbreon', 'shade', 'eclipse'],
  ] as const)('gives %s its own basic and three special ranks', (character, basicKind, specialKind) => {
    expect(attackFrames).toContain(basicKind);
    expect(attackFrames).toContain(specialKind);
    expect(basic(character)).toMatchObject({ kind: basicKind, damage: 1, cooldown: 800 });
    for (const invalid of [-1, 0, 0.5, 4]) expect(special(character, invalid)).toBeNull();
    const [first, second, third] = [1, 2, 3].map((rank) => special(character, rank)!);
    for (const attack of [first, second, third]) expect(attack.kind).toBe(specialKind);
    expect(second.width).toBeGreaterThan(first.width);
    expect(third.width).toBeGreaterThan(second.width);
    expect(second.cooldown).toBeLessThan(first.cooldown);
    expect(third.cooldown).toBeLessThan(second.cooldown);
  });

  it('distinguishes the travelling wave, close sweep and explosive projectile', () => {
    expect(special('Vaporeon', 3)).toMatchObject({ pierce: true, follow: false, height: 78, damage: 2 });
    const sweep = special('Leafeon', 3)!;
    expect(sweep).toMatchObject({ pierce: true, follow: true, width: 176, damage: 3, speed: 0 });
    expect(attackOrigin(100, 50, -1, sweep)).toEqual({ x: 2, y: 50 });
    expect(special('Umbreon', 3)).toMatchObject({ pierce: false, follow: false, splash: 100, damage: 2 });
  });
});
