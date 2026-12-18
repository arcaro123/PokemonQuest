import type Phaser from 'phaser';
import type { Platform } from '../levels/level1';

// Shadow, recessed face, stone, surface, highlight, lit facet, underside of lip, glint.
export const palettes = [
  [0x10212b, 0x263336, 0x624536, 0x80bb27, 0xcdf145, 0xa3693c, 0x307024, 0xf3ff97],
  [0x182b4f, 0x49577b, 0x948793, 0x93c43f, 0xe7ee76, 0xf6d5aa, 0x438345, 0xfff6ca],
  [0x101031, 0x252253, 0x46377d, 0x8160da, 0x73ddfc, 0x6759bd, 0x403494, 0xe5faff],
  [0x1c244b, 0x343e75, 0x536eab, 0xc5deff, 0xf7faff, 0x8097cb, 0x839feb, 0xfff2e6],
  [0x190f24, 0x30213b, 0x503047, 0xb54a34, 0xff9034, 0x8e4242, 0x6a2a3a, 0xffe680],
  [0x19142f, 0x342b55, 0x554778, 0xb28668, 0xf6cc79, 0x8a78ad, 0x725070, 0xffefb8],
];

export function supportFor(platforms: Platform[]) {
  return platforms
    .filter(
      (q) =>
        q.height < 50 &&
        q.width >= 120 &&
        q.x >= 0 &&
        q.x + q.width <= 1024 &&
        670 - q.y - q.height >= 90 &&
        670 - q.y - q.height <= 250 &&
        platforms.some((f) => f.y === 670 && f.x <= q.x + 14 && f.x + f.width >= q.x + q.width - 14),
    )
    .sort((a, b) => b.width - a.width || b.y - a.y)[0];
}

export function rng(seed: number) {
  let n = seed >>> 0;
  return (a: number, b: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return a + Math.floor((n / 4294967296) * (b - a + 1));
  };
}

type Dot = (x: number, y: number, color: number) => void;

// Each texel maps to two world pixels. Only the image is drawn during play.
export function pixelArt(
  scene: Phaser.Scene,
  key: string,
  p: Platform,
  paint: (dot: Dot, w: number, h: number) => void,
) {
  if (!scene.textures.exists(key)) {
    const w = Math.ceil(p.width / 2),
      h = Math.ceil(p.height / 2);
    const texture = scene.textures.createCanvas(key, w, h)!;
    const context = texture.getContext(),
      pixels = context.createImageData(w, h);
    paint(
      (x, y, c) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = 4 * (y * w + x);
        pixels.data[i] = c >> 16;
        pixels.data[i + 1] = (c >> 8) & 255;
        pixels.data[i + 2] = c & 255;
        pixels.data[i + 3] = 255;
      },
      w,
      h,
    );
    context.putImageData(pixels, 0, 0);
    texture.refresh();
  }
  return scene.add.image(p.x, p.y, key).setOrigin(0).setDisplaySize(p.width, p.height);
}

export function drawTerrain(scene: Phaser.Scene, p: Platform, region: number, level: number) {
  const random = rng(level * 1000003 + p.x * 131 + p.y * 313 + p.width * 17 + p.height);
  const [ink, shade, stone, cap, light, face, rim, glint] = palettes[region];
  const floor = p.height >= 50;
  const key = ['terrain', region, level, p.x, p.y, p.width, p.height].join('-');
  return pixelArt(scene, key, p, (dot, w, h) => {
    for (let x = 0; x < w; x++) {
      const depth = floor ? h : region === 5 ? h - 1 : Math.min(h - 4, 9 + Math.min(x, w - 1 - x));
      for (let y = 2; y < depth; y++) dot(x, y, ink);
    }
    // Adjacent outcrops overlap. Their lower silhouette recedes at both ends.
    for (let start = 0; start < w; ) {
      const size = random(6, 14),
        slope = random(-2, 2),
        depth = random(h - 5, h - 1);
      const bright = random(0, 3) > 0;
      for (let y = 1; y < h; y++) {
        const offset = Math.trunc((y * slope) / 8);
        for (let i = 0; i < size; i++) {
          const x = start + i + offset;
          const inset = Math.min(i, size - 1 - i);
          const bevel = Math.max(0, 3 - inset);
          const foot = floor ? h + 1 : Math.min(depth - bevel, 8 + Math.min(x, w - 1 - x));
          if (y > foot) continue;
          let color = bright ? stone : shade;
          if (i < 3 + (y >> 3) && y < depth - 2 && bright) color = face;
          if (i >= size - 3 || y > depth - 3) color = shade;
          if (i === size - 1 || y === foot || x === 0 || x === w - 1) color = ink;
          if (random(0, 20) === 0 && inset >= 2 && y < foot - 1) color = bright ? shade : stone;
          dot(x, y, color);
        }
      }
      start += size;
    }

    // Break the cap into small scallops without moving the landing line.
    for (let x = 0; x < w; ) {
      const n = random(4, 11),
        drop = random(3, region === 3 ? 8 : 6);
      const sunny = random(0, 3) > 0;
      for (let i = 0; i < n; i++) {
        const u = x + i,
          edge = Math.min(i, n - i - 1);
        const d = region === 5 ? 3 : drop - Number(edge === 0);
        dot(u, 0, ink);
        dot(u, 1, sunny && edge > 0 ? (random(0, 4) ? light : glint) : cap);
        for (let y = 2; y <= d; y++) {
          const c = y === d ? rim : y === 2 && sunny && random(0, 2) ? light : cap;
          dot(u, y, c);
        }
        dot(u, d + 1, shade);
        if (region === 0 || region === 1) {
          if (random(0, 3) === 0) dot(u, d + 1, rim);
          if (edge > 0 && random(0, 5) === 0) dot(u, 3, light);
        }
      }
      x += n;
    }

    if (region === 0 || region === 1) {
      // Long ivy in the forest, shorter tufts on the coastal chalk.
      for (let x = random(3, 11); x < w - 2; x += random(9, 21)) {
        const len = random(7, region === 0 ? h - 1 : 10);
        let u = x;
        for (let y = 4; y < len; y++) {
          if (y % 3 === 0) u += random(-1, 1);
          dot(u + 1, y, ink);
          dot(u, y, rim);
          if (y % 3 === 1) {
            const side = y % 2 ? 1 : -1;
            dot(u + side, y, cap);
            dot(u + side, y + 1, rim);
            dot(u, y, y < 8 ? light : cap);
          }
        }
      }
    } else if (region === 2 || region === 3) {
      // Crystal clusters alternate amethyst and cyan. Snow trails into blue icicles.
      for (let x = random(3, 9); x < w - 3; x += random(10, 21)) {
        const ice = region === 3;
        const tint = ice || random(0, 1) ? light : 0xe696ff;
        const base = ice ? rim : tint === light ? 0x3388d1 : 0x9c4cdb;
        for (let j = 0; j < 2; j++) {
          const u = x + 4 * j,
            top = random(3, 5),
            len = j === 0 ? random(7, 10) : random(3, 6);
          for (let k = 0; k < len; k++) {
            const cx = u + (ice ? 0 : k >> 2),
              y = top + k;
            dot(cx, y, tint);
            if (k < len - 2) dot(cx + 1, y, base);
            if (k < len / 2) dot(cx - 1, y, ice ? cap : base);
            if (k === 1 || k === 2) dot(cx, y, glint);
          }
        }
      }
    } else if (region === 4) {
      for (let x = 4; x < w - 3; x += random(13, 25)) {
        let u = x;
        const end = random(7, h - 2);
        for (let y = 2; y < end; y++) {
          if (y % 2 === 0) u += random(-1, 1);
          dot(u - 1, y, rim);
          dot(u + 1, y, 0xe44c22);
          dot(u, y, y < end - 2 && random(0, 2) ? glint : light);
        }
      }
    } else {
      // Mortared blocks and gilt diamond inlays echo the citadel's windows.
      for (let y = 5; y < h - 3; y += 6) {
        for (let x = 1; x < w - 1; x++) {
          const joint = (x + y) % 11;
          dot(x, y, ink);
          for (let i = 1; i <= 5 && i + y < h - 2; i++) {
            dot(x, y + i, joint === 0 ? ink : i === 1 ? face : joint > 8 || i === 5 ? shade : stone);
          }
        }
      }
      for (const x of [6, Math.floor(w / 2), w - 7]) {
        for (let y = -3; y <= 3; y++) {
          const d = 3 - Math.abs(y);
          for (let i = -d; i <= d; i++) dot(x + i, 7 + y, Math.abs(i) === d ? light : ink);
        }
        dot(x, 7, 0xf5aeff);
      }
    }
  });
}

export function drawStructure(scene: Phaser.Scene, p: Platform, region: number, level: number) {
  const [ink, shade, stone, , , face] = palettes[region];
  const top = p.y + p.height - 12;
  const bounds = { x: p.x + 10, y: top, width: p.width - 20, height: 670 - top };
  const key = ['structure', region, level, p.x, p.y, p.width, p.height].join('-');
  return pixelArt(scene, key, bounds, (dot, w, h) => {
    const radius = Math.floor(w * 0.32),
      spring = radius + 10;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const edge = Math.min(x, w - 1 - x);
        const dx = Math.abs(x - (w - 1) / 2);
        const distance = Math.hypot(dx, Math.max(0, spring - y)) - radius;
        const cornice = y < 10 || y >= h - 5 || Math.abs(y - spring) < 2;
        if (distance < 0 || edge < (cornice ? 0 : 4)) continue;
        const joint = (x + Math.floor(y / 7) * 5) % 11;
        let c = y % 7 === 0 || joint === 0 ? shade : y % 7 === 1 ? face : stone;
        if (x > w / 2 || edge <= 5 || y < 8) c = c === face ? stone : c === stone ? shade : ink;
        if (distance < 5 && y < spring) {
          const angle = Math.atan2(spring - y, x - w / 2);
          c = Math.floor(angle * radius) % 7 === 0 ? ink : stone;
        }
        if (cornice) c = y % 3 === 0 ? stone : shade;
        if (distance < 1 || edge === (cornice ? 0 : 4)) c = ink;
        dot(x, y, c);
      }
    }
  }).setDepth(-1);
}

type Point = [number, number];
const points = (p: Point[]) => p.map(([x, y]) => ({ x, y }));
function art(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  paint: (g: Phaser.GameObjects.Graphics) => void,
  x: number,
  y: number,
  depth: number,
) {
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    paint(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }
  return scene.add
    .image(x, y, key)
    .setOrigin(0)
    .setDisplaySize(w * 2, h * 2)
    .setDepth(depth);
}
export function drawDecoration(
  scene: Phaser.Scene,
  x: number,
  y: number,
  region: number,
  size: number,
  variant: number,
) {
  const n = (size / 2) | 0,
    [dark, mid, rock, cap, accent] = palettes[region],
    random = rng(region * 123 + variant * 17 + size);
  return art(
    scene,
    'decor-' + region + '-' + size + '-' + variant,
    n,
    n,
    (g) => {
      for (const ratio of variant === 0 ? [0.25, 0.5, 0.75] : variant === 1 ? [0.35, 0.67] : [0.5]) {
        const cx = (n * ratio) | 0,
          h = random(Math.max(3, (n / 3) | 0), n - 2);
        if (region === 2 || region === 3) {
          const w = Math.max(2, (n / 6) | 0);
          g.fillStyle(mid).fillPoints(
            points([
              [cx - w, n - 2],
              [cx - w, n - h + 3],
              [cx, n - h],
              [cx + w, n - h + 4],
              [cx + w, n - 2],
            ]),
            true,
          );
          g.fillStyle(cap).fillPoints(
            points([
              [cx, n - h],
              [cx + w, n - h + 4],
              [cx + w, n - 2],
              [cx, n - 3],
            ]),
            true,
          );
          g.lineStyle(1, accent).lineBetween(cx, n - h + 1, cx, n - 4);
        } else if (region === 0 || region === 1) {
          g.lineStyle(2, rock).lineBetween(cx, n - 2, cx, n - h);
          if (variant === 1) {
            g.fillStyle(accent).fillRect(cx - 2, n - h - 2, 5, 4);
            g.fillStyle(cap).fillRect(cx, n - h - 1, 2, 2);
          } else
            g.fillStyle(region === 0 ? cap : accent).fillPoints(
              points([
                [cx - 3, n - h + 2],
                [cx, n - h - 2],
                [cx + 3, n - h + 2],
              ]),
              true,
            );
        }
      }
      if (region === 4 || region === 5) {
        g.fillStyle(dark).fillPoints(
          points([
            [1, n - 2],
            [3, n / 2],
            [n / 2, 2],
            [n - 2, n / 2],
            [n - 1, n - 2],
          ]),
          true,
        );
        g.fillStyle(mid).fillPoints(
          points([
            [n / 2, 3],
            [n - 3, n / 2],
            [n - 2, n - 2],
            [n / 2, n - 3],
          ]),
          true,
        );
        g.lineStyle(1, accent).strokePoints(
          points([
            [n / 2, 3],
            [n / 2 - 2, n / 2],
            [n / 2 + 2, n - 3],
          ]),
          false,
        );
      }
    },
    x - size / 2,
    y - size,
    1,
  );
}
