import type Phaser from 'phaser';
import { WIDTH } from '../core/config';
import type { EnemyKind } from './roster';

export const enemyHeight: Record<EnemyKind, number> = {
  sine: 46,
  patrol: 56,
  chaser: 50,
  ground_chaser: 88,
};

// Each segment represents one hit point. Only generate a texture when a new
// health state is seen. Enemies sharing the same state share the texture.
function healthTexture(scene: Phaser.Scene, max: number, hp: number) {
  const key = 'hp-' + max + '-' + hp;
  if (!scene.textures.exists(key)) {
    const art = scene.make.graphics({ x: 0, y: 0 }, false);
    const segment = max === 1 ? 28 : max === 2 ? 16 : 12;
    const width = (segment + 2) * max + 4;
    const color = hp / max > 0.5 ? 0x57ed91 : hp / max > 1 / 3 ? 0xffc14c : 0xff585e;
    art
      .fillStyle(0x101827)
      .fillRect(2, 0, width - 4, 12)
      .fillRect(0, 2, width, 8);
    art.fillStyle(0xf5f8ff, 0.78).fillRect(2, 1, width - 4, 1);
    for (let i = 0; i < max; i++) {
      const x = 3 + i * (segment + 2);
      art.fillStyle(i < hp ? color : 0x485164).fillRect(x, 3, segment, 6);
      if (i < hp) art.fillStyle(0xffffff, 0.48).fillRect(x, 3, segment, 2);
    }
    art.generateTexture(key, width, 12);
    art.destroy();
  }
  return key;
}

export function createHealth(sprite: Phaser.GameObjects.Image, max: number) {
  const bar = sprite.scene.add.image(0, 0, healthTexture(sprite.scene, max, max)).setDepth(7);
  sprite.once('destroy', () => bar.destroy());
  positionHealth(bar, sprite);
  return bar;
}

export function setHealth(bar: Phaser.GameObjects.Image, max: number, hp: number) {
  bar.setVisible(hp > 0);
  if (hp > 0) bar.setTexture(healthTexture(bar.scene, max, hp));
}

function positionHealth(bar: Phaser.GameObjects.Image, sprite: Phaser.GameObjects.Image) {
  const margin = bar.width / 2 + 2;
  const x = Math.min(WIDTH - margin, Math.max(margin, Math.round(sprite.x)));
  const y = Math.round(sprite.y - sprite.displayHeight * sprite.originY - 10);
  bar.setPosition(x, Math.max(8, y));
}

type Target = { sprite: Phaser.GameObjects.Image; health: Phaser.GameObjects.Image };

// Crossing enemies keep separate bars. Resolve upward in a stable order so
// that no textures, graphics or rectangles need to be allocated during play.
export function positionHealthBars(enemies: readonly Target[]) {
  for (let i = 0; i < enemies.length; i++) {
    const { sprite, health } = enemies[i];
    if (!sprite.active) {
      health.setVisible(false);
      continue;
    }
    positionHealth(health, sprite);
    for (let j = 0; j < i; j++) {
      const other = enemies[j].health;
      if (!other.visible || Math.abs(health.x - other.x) >= (health.width + other.width) / 2 + 2) continue;
      if (Math.abs(health.y - other.y) < health.height + 2) {
        health.y = other.y - health.height - 2;
        // A third bar might already occupy this higher position.
        j = -1;
      }
    }
  }
}
