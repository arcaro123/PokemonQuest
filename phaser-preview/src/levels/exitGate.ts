import Phaser from 'phaser';
import type { Platform } from './level1';
import { palettes } from '../biomes/terrain';

// Two world pixels per tile, origin at the middle of the sill.
const lights = [0x8bf795, 0x5df4ff, 0xd393ff, 0x91e7ff, 0xff884e, 0xffda73];
const ink = 0x111429,
  bronze = 0xad5a33,
  gold = 0xf5b84f,
  glint = 0xffedaa;
export class ExitGate {
  readonly bounds: Phaser.Geom.Rectangle;
  private panels: Phaser.GameObjects.Graphics[] = [];
  private gems: Phaser.GameObjects.Rectangle[] = [];
  private lock: Phaser.GameObjects.Graphics;
  private light: Phaser.GameObjects.Graphics;
  private open = false;
  constructor(
    private scene: Phaser.Scene,
    rect: Platform,
    region: number,
  ) {
    this.bounds = new Phaser.Geom.Rectangle(rect.x, rect.y, rect.width, rect.height);
    const root = scene.add.container(this.bounds.centerX, this.bounds.bottom).setDepth(3).setScale(2);
    const layer = () => {
      const g = scene.add.graphics();
      root.add(g);
      return g;
    };
    const [, , stone, , , facet] = palettes[region],
      accent = lights[region];
    const tile = (
      g: Phaser.GameObjects.Graphics,
      color: number,
      x: number,
      y: number,
      w: number,
      h: number,
    ) => g.fillStyle(color).fillRect(x, y, w, h);
    const arch = (g: Phaser.GameObjects.Graphics, r: number, color: number) => {
      for (let x = -r; x < r; x++) {
        const top = 30 + Math.round(Math.sqrt(r * r - (x + 0.5) ** 2));
        tile(g, color, x, -top, 1, top);
      }
    };
    const frame = layer();
    for (const [r, c] of [
      [21, ink],
      [20, facet],
      [19, stone],
      [16, ink],
      [15, gold],
      [14, bronze],
      [13, ink],
      [12, accent],
    ])
      arch(frame, r, c);
    this.light = layer();
    arch(this.light, 10, 0xfffbcf);
    arch(this.light, 8, 0xffffff);
    for (const side of [-1, 1]) {
      const door = layer().setPosition(12 * side, 0);
      this.panels.push(door);
      for (let x = 0; x < 12; x++) {
        const y = -30 - Math.floor(Math.sqrt(144 - (11 - x) ** 2));
        tile(door, [ink, 0x854632, 0x653141, 0x54283a][x % 4], side === 1 ? -x - 1 : x, y, 1, -y);
      }
      for (const row of [-26, -11]) {
        tile(door, ink, side === 1 ? -9 : 0, row, 9, 4);
        tile(door, bronze, side === 1 ? -8 : 0, row + 1, 8, 2);
        tile(door, gold, side === 1 ? -7 : 1, row + 1, 6, 1);
        tile(door, glint, side === 1 ? -3 : 2, row + 1, 1, 1);
      }
      for (const [row, w, h] of [
        [-32, 10, 5],
        [-7, 10, 4],
        [-4, 12, 4],
      ]) {
        const x = side * 18 - w / 2;
        tile(frame, ink, x, row, w, h);
        tile(frame, bronze, x + 1, row + 1, w - 2, h - 2);
        tile(frame, gold, x + 1, row + 1, w - 2, 1);
        tile(frame, glint, x + 2, row + 1, 2, 1);
      }
      for (let i = 0; i < 4; i++) {
        const x = 18 * side,
          y = -10 - 5 * i;
        frame
          .fillStyle(ink)
          .fillTriangle(x, y - 2, x - 2, y, x + 2, y)
          .fillTriangle(x, y + 2, x - 2, y, x + 2, y);
        const gem = scene.add.rectangle(x, y, 2, 2, 0x54516b).setAngle(45);
        root.add(gem);
        this.gems.push(gem);
      }
      for (const [x, y] of [
        [14, -40],
        [10, -44],
        [17, -36],
      ])
        tile(frame, ink, side * x - 1, y, 2, 2);
    }
    const crest = layer();
    for (const [r, color] of [
      [8, ink],
      [7, gold],
      [6, ink],
      [5, accent],
    ])
      crest.fillStyle(color).fillCircle(0, -47, r);
    crest.fillStyle(0xfff6d5).fillRect(-4, -46, 8, 2).fillRect(-3, -44, 6, 1);
    tile(crest, ink, -6, -48, 12, 2);
    crest.fillStyle(ink).fillCircle(0, -47, 3).fillStyle(glint).fillCircle(0, -47, 1.5);
    this.lock = layer();
    tile(this.lock, ink, -4, -25, 8, 10);
    tile(this.lock, glint, -3, -24, 6, 5);
    tile(this.lock, ink, -2, -23, 4, 4);
    tile(this.lock, ink, -6, -21, 12, 9);
    tile(this.lock, gold, -5, -20, 10, 7);
    tile(this.lock, glint, -5, -20, 10, 1);
    tile(this.lock, bronze, -5, -14, 10, 1);
    tile(this.lock, ink, -1, -18, 2, 3);
    const step = layer();
    tile(step, ink, -16, -4, 32, 4);
    tile(step, facet, -15, -3, 30, 2);
    tile(step, glint, -14, -3, 28, 1);
  }
  progress(count: number) {
    for (let i = 0; i < this.gems.length; i++) {
      const n = (i % 4) * 2 + Math.floor(i / 4);
      this.gems[i].setFillStyle(n < count ? 0xfff6bd : 0x54516b);
    }
  }
  reveal() {
    if (this.open) return;
    this.open = true;
    this.lock.setVisible(false);
    this.scene.tweens.add({ targets: this.panels, scaleX: 0, duration: 540, ease: 'Sine.easeInOut' });
    this.scene.tweens.add({ targets: this.light, alpha: 0.4, yoyo: true, repeat: -1, duration: 680 });
    const { centerX: x, bottom: y } = this.bounds;
    for (let i = 0; i < 9; i++) {
      const spark = this.scene.add
        .rectangle(x + ((i * 17) % 43) - 21, y - 10, 4, 4, 0xfff9ae)
        .setDepth(3.1)
        .setAngle(45);
      this.scene.tweens.add({
        targets: spark,
        y: y - 84,
        alpha: 0,
        repeat: -1,
        duration: 850 + (i % 3) * 95,
        delay: i * 120,
      });
    }
  }
  enter(player: Phaser.GameObjects.Sprite, done: () => void) {
    this.scene.tweens.add({
      targets: player,
      x: this.bounds.centerX,
      y: this.bounds.bottom - 20,
      alpha: 0,
      scaleX: player.scaleX * 0.45,
      scaleY: player.scaleY * 0.45,
      duration: 650,
      ease: 'Sine.easeInOut',
      onComplete: done,
    });
  }
}
