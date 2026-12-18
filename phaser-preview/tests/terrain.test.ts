import type Phaser from 'phaser';
import { it, expect } from 'vitest';
import { drawTerrain, supportFor, palettes } from '../src/biomes/terrain';
import { drawCloudPlatform } from '../src/biomes/clouds';
import { regionalPlatforms } from '../src/levels/regional';

it('selects only supported platforms, with an open playable space', () => {
  expect(palettes).toHaveLength(6);
  for (let level = 1; level <= 10; level++) {
    const platforms = regionalPlatforms(level);
    const p = supportFor(platforms);
    if (p) {
      expect(670 - p.y - p.height).toBeGreaterThanOrEqual(90);
      expect(670 - p.y - p.height).toBeLessThanOrEqual(250);
      expect(
        platforms.some((f) => f.y === 670 && f.x <= p.x + 14 && f.x + f.width >= p.x + p.width - 14),
      ).toBe(true);
    }
  }
});

it('caches each biome and keeps the landing line opaque at the full, odd platform width', () => {
  const keys = new Set<string>();
  const p = Object.freeze({ x: 400, y: 455, width: 225, height: 30 });
  let uploads = 0;
  const scene = {
    textures: {
      exists: (key: string) => keys.has(key),
      createCanvas(key: string, width: number, height: number) {
        keys.add(key);
        return {
          getContext: () => ({
            createImageData: () => ({ data: new Uint8ClampedArray(width * height * 4) }),
            putImageData({ data }: ImageData) {
              const top = data.slice(0, width * 4).filter((_, i) => i % 4 === 3);
              expect(top.every((alpha) => alpha === 255)).toBe(true);
            },
          }),
          refresh: () => uploads++,
        };
      },
    },
    add: {
      image(x: number, y: number) {
        expect([x, y]).toEqual([p.x, p.y]);
        return {
          setOrigin(origin: number) {
            expect(origin).toBe(0);
            return this;
          },
          setDisplaySize(width: number) {
            expect(width).toBe(p.width);
          },
        };
      },
    },
  } as unknown as Phaser.Scene;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < 6; i++) drawTerrain(scene, p, i, 2 * i + 1);
    for (const i of [1, 3]) drawCloudPlatform(scene, p, i);
    expect(uploads).toBe(8);
  }
});
