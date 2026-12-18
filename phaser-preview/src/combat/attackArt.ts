import type Phaser from 'phaser';
export const attackFrames = [
  'spark',
  'bolt',
  'needle',
  'ring',
  'ember',
  'fire',
  'bubble',
  'wave',
  'leaf',
  'razor',
  'shade',
  'eclipse',
] as const;
export function attackTexture(kind: string, elapsed: number) {
  return kind + '-' + (Math.floor(Math.max(0, elapsed) / 55) % 4);
}
export function createAttackArt(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (const kind of attackFrames)
    for (let f = 0; f < 4; f++) {
      const key = kind + '-' + f;
      if (scene.textures.exists(key)) continue;
      g.clear();
      if (kind === 'spark' || kind === 'bolt') {
        const w = kind === 'bolt' ? 340 : 28,
          h = kind === 'bolt' ? 54 : 18,
          step = kind === 'bolt' ? 17 : 7;
        const points = [{ x: 1, y: h / 2 }];
        for (let x = step; x < w - 2; x += step)
          points.push({ x, y: h / 2 + Math.sin((x / step + f) * 2.1) * h * 0.29 });
        points.push({ x: w - 2, y: h / 2 });
        g.lineStyle(kind === 'bolt' ? 10 : 5, 0xc79912, 0.65).strokePoints(points, false);
        g.lineStyle(kind === 'bolt' ? 5 : 3, 0xffe628).strokePoints(points, false);
        g.lineStyle(2, 0xffffdc).strokePoints(points, false);
        g.generateTexture(key, w, h);
      } else if (kind === 'needle') {
        g.fillStyle(0x367aa7).fillTriangle(0, 7, 30, 1, 30, 13);
        g.fillStyle(0xbdeeff).fillTriangle(8, 7, 32, 4, 32, 10);
        g.fillStyle(0xffffff).fillRect(20 + f, 6, 9, 2);
        g.generateTexture(key, 34, 14);
      } else if (kind === 'ring') {
        g.lineStyle(5, 0x347ca8, 0.6).strokeEllipse(17, 36, 26, 64);
        g.lineStyle(3, 0x78c8ff).strokeEllipse(17, 36, 20 + f * 2, 60);
        g.lineStyle(1, 0xe5faff).strokeEllipse(17, 36, 15 + f * 2, 56);
        g.generateTexture(key, 34, 72);
      } else if (kind === 'fire' || kind === 'ember') {
        const w = kind === 'fire' ? 40 : 24,
          c = w / 2;
        g.fillStyle(0xaa3324).fillPoints(
          [
            { x: 1, y: c },
            { x: c - 3, y: 3 + f },
            { x: c + 5, y: 2 },
            { x: w - 2, y: c },
            { x: c + 4, y: w - 2 },
            { x: c - 4, y: w - 4 - f },
          ],
          true,
        );
        g.fillStyle(0xff781e).fillCircle(c + 2, c, c - 5);
        g.fillStyle(0xffd568).fillCircle(c + 4, c - 2, Math.max(3, c / 2 - (f % 2)));
        g.fillStyle(0xfff0b5).fillCircle(c + 5, c - 3, 3);
        g.generateTexture(key, w, w);
      } else {
        drawElement(g, kind, key, f);
      }
    }
  g.destroy();
}

type Graphics = Phaser.GameObjects.Graphics;

function leaf(g: Graphics, x: number, y: number, angle: number, scale: number) {
  g.save().translateCanvas(x, y).rotateCanvas(angle).scaleCanvas(scale, scale);
  const blade = [
    { x: -12, y: 1 },
    { x: -6, y: -6 },
    { x: 2, y: -7 },
    { x: 14, y: 0 },
    { x: 6, y: 5 },
    { x: -4, y: 7 },
  ];
  g.fillStyle(0x298843).fillPoints(blade, true);
  g.lineStyle(2, 0x13442d).strokePoints(blade, true);
  g.fillStyle(0xb9f74f).fillPoints([...blade.slice(0, 4), { x: -3, y: -1 }], true);
  g.lineStyle(2, 0xf6ffd7).lineBetween(-14, 2, 11, -1);
  g.restore();
}

function drawElement(g: Graphics, kind: string, key: string, frame: number) {
  const pulse = [0, 1, 0.5, -1][frame];
  switch (kind) {
    case 'bubble':
      g.fillStyle(0x0b5495).fillCircle(13, 13, 13);
      g.fillStyle(0x3e97ed).fillCircle(13, 13, 11);
      g.fillStyle(0x72efff).fillCircle(13, 11 + pulse, 9);
      g.lineStyle(2, 0xecffff).strokeCircle(13, 13, 10);
      g.fillStyle(0xffffff)
        .fillCircle(9 + pulse, 9, 3)
        .fillCircle(17, 16 - pulse, 1.5);
      g.generateTexture(key, 26, 26);
      break;
    case 'wave': {
      // A curling crest with two bands of foam and droplets.
      const crest = [
        { x: 0, y: 73 },
        { x: 13, y: 65 },
        { x: 18, y: 49 },
        { x: 15, y: 25 },
        { x: 19, y: 12 },
        { x: 30, y: 5 },
        { x: 43, y: 7 },
        { x: 52, y: 16 },
        { x: 54, y: 25 },
        { x: 47, y: 21 + pulse },
        { x: 40, y: 25 },
        { x: 38, y: 36 },
        { x: 43, y: 50 },
        { x: 52, y: 62 },
        { x: 54, y: 74 },
      ];
      g.fillStyle(0x1974cf).fillPoints(crest, true);
      g.lineStyle(3, 0x0b396c).strokePoints(crest, true);
      g.fillStyle(0x4de8ff).fillPoints(
        [...crest.slice(3, 13), { x: 36, y: 59 }, { x: 26, y: 68 }, { x: 31, y: 45 }],
        true,
      );
      g.lineStyle(4, 0xf1ffff).strokePoints(crest.slice(3, 11), false);
      g.lineStyle(3, 0x87faff).strokePoints(
        [
          { x: 9, y: 72 },
          { x: 20, y: 62 },
          { x: 24, y: 48 - frame * 2 },
        ],
        false,
      );
      g.fillStyle(0xe5ffff)
        .fillCircle(9 + frame, 17 - frame * 3, 3)
        .fillCircle(14, 3 - pulse, 2)
        .fillCircle(49, 33 + pulse * 3, 2);
      g.generateTexture(key, 56, 78);
      break;
    }
    case 'leaf':
      leaf(g, 16, 9, pulse * 0.15, 1);
      g.generateTexture(key, 32, 18);
      break;
    case 'razor':
      // Leave both ends transparent around the tips of the slashes.
      for (let i = 0; i < 3; i++) {
        const path = Array.from({ length: 17 }, (_, j) => {
          const u = j / 16;
          return {
            x: 4 + u * 164,
            y: 33 + i * 14 + (1 - i) * pulse * 3 - 19 * Math.sin(u * Math.PI) - u * 10,
          };
        });
        g.lineStyle(9, 0x155f36, 0.65).strokePoints(path, false);
        g.lineStyle(5, 0x8bef4e).strokePoints(path, false);
        g.lineStyle(2, 0xfaffc1).strokePoints(path, false);
        const point = path[4 + i * 3 + frame];
        leaf(g, point.x, point.y, (i - 1) * 0.45, 0.8);
      }
      g.generateTexture(key, 176, 72);
      break;
    case 'shade':
      g.fillStyle(0x241139)
        .fillTriangle(0, 2 + frame, 19, 19, 22, 6)
        .fillCircle(19, 11, 11);
      g.fillStyle(0x964ee6)
        .fillTriangle(0, 17 - frame, 22, 15, 20, 7)
        .fillCircle(20, 11, 8);
      g.fillStyle(0xf5c4ff).fillCircle(21, 10, 6);
      g.fillStyle(0x321146).fillCircle(18, 9 + pulse, 5);
      g.generateTexture(key, 30, 22);
      break;
    case 'eclipse':
      g.fillStyle(0x432157).fillCircle(20, 20, 18);
      g.lineStyle(3, 0xb46aff).strokeCircle(20, 20, 16 + pulse);
      g.fillStyle(0xffed94).fillCircle(20, 20, 12);
      g.fillStyle(0x160d2c).fillCircle(17, 18 + pulse, 11);
      for (let i = 0; i < 3; i++) {
        const angle = ((i * 4 + frame) * Math.PI) / 6;
        g.fillStyle(0xf2d7ff).fillCircle(20 + 17 * Math.cos(angle), 20 + 17 * Math.sin(angle), 2);
      }
      g.generateTexture(key, 40, 40);
      break;
  }
}
