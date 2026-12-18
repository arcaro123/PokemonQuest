import type Phaser from 'phaser';
import type { Platform } from '../levels/level1';
import { pixelArt, rng, supportFor } from './terrain';

export function cloudPlatform(level: number, p: Platform, platforms: Platform[]): boolean {
  const region = Math.floor((level - 1) / 2);
  return (region === 1 || region === 3) && p.height < 50 && p.y < 420 && p !== supportFor(platforms);
}

export function drawCloudPlatform(scene: Phaser.Scene, p: Platform, region: number) {
  const key = ['cloud', region, p.x, p.y, p.width, p.height].join('-');
  const random = rng(p.x * 131 + p.y * 313 + p.width * 17 + region * 1000003);
  const [ink, shadow, shade, mist, glow] =
    region === 1
      ? [0x345584, 0x608fc6, 0x93c8eb, 0xcfedff, 0xfffbe9]
      : [0x403973, 0x786eb6, 0xa2afea, 0xd8dcff, 0xffede5];

  // Rounded banks catch sunlight from above. Only the mist extends below the body.
  return pixelArt(scene, key, { ...p, height: p.height + 12 }, (dot, w, h) => {
    const base = Math.floor(p.height / 4);
    for (let x = 0; x < w; x++) {
      for (let y = 0; y <= base; y++) dot(x, y, shade);
    }
    for (let layer = 0; layer < 2; layer++) {
      let x = 0;
      while (x < w) {
        const radius = layer ? random(4, 8) : random(7, 12);
        const center = Math.min(w - radius, x + radius);
        const y = layer ? random(3, 5) : Math.min(base, h - 1 - radius);
        for (let dx = -radius; dx <= radius; dx++) {
          const arc = Math.round(Math.sqrt(radius * radius - dx * dx));
          for (let dy = -arc; dy <= arc; dy++) {
            const color = layer
              ? dy >= arc - 1
                ? shade
                : dy < -1
                  ? glow
                  : mist
              : dy === arc
                ? ink
                : dy >= arc - 2
                  ? shadow
                  : dy > 0
                    ? shade
                    : mist;
            dot(center + dx, y + dy, color);
          }
        }
        if (center + radius >= w) break;
        x = center + Math.floor(radius / 2);
      }
    }
    for (let x = 0; x < w; x++) {
      dot(x, 0, ink);
      dot(x, 1, 0xffffff);
      dot(x, 2, glow);
    }
  });
}
