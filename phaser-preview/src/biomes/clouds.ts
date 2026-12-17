import type Phaser from 'phaser';
import type {Platform} from '../levels/level1';
import {supportFor} from './terrain';

export function cloudPlatform(level: number, p: Platform, platforms: Platform[]): boolean {
  const region = Math.floor((level - 1) / 2);
  return (region === 1 || region === 3) && p.height < 50 && p.y < 420 && p !== supportFor(platforms);
}

export function drawCloudPlatform(scene: Phaser.Scene, p: Platform, region: number) {
  // The outline is static. Bake it once to avoid triangulating every lobe on each frame.
  const key = ['cloud', region, p.x, p.y, p.width, p.height].join('-');
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({x: 0, y: 0}, false);
    const [shadow, mid, light] = region === 1
      ? [0x668ba3, 0xaecbdc, 0xddebef]
      : [0x7093ba, 0xb5cfe6, 0xe7f3fa];
    let seed = (p.x * 131 + p.y * 313 + p.width * 17 + region * 1000003) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const outline = [{x: 0, y: 0}, {x: p.width, y: 0}, {x: p.width, y: p.height / 2}];
    for (let x = p.width; x > 0;) {
      x = Math.max(0, x - 2 * (3 + Math.floor(rand() * 8)));
      outline.push({x, y: p.height + 2 * Math.floor(rand() * 10) - 6});
    }
    outline.push({x: 0, y: p.height / 2});
    g.fillStyle(shadow).fillPoints(outline, true);
    for (let x = 0; x < p.width;) {
      const span = Math.min(p.width - x, 14 + 2 * Math.floor(rand() * 13));
      const low = 14 + 2 * Math.floor(rand() * 9);
      g.fillStyle(mid).fillPoints([
        {x, y: 0}, {x: x + span, y: 0}, {x: x + span, y: low - 6},
        {x: x + span - 4, y: low}, {x: x + 4, y: low}, {x, y: low - 6}
      ], true);
      x += span;
    }
    g.fillStyle(light).fillRect(0, 0, p.width, 2);
    // Only the artwork extends below the collision surface.
    g.generateTexture(key, p.width, p.height + 12);
    g.destroy();
  }
  return scene.add.image(p.x, p.y, key).setOrigin(0);
}
