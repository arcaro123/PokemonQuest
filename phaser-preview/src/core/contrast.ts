import type Phaser from 'phaser';

// The dark cave silhouettes otherwise disappear against the shaded rock.
// Bake a thin rim once at load time. Keep every frame in its original cell
// so flipping, hit tests and the walking baseline are unchanged.
export function prepareContrast(scene: Phaser.Scene) {
  const edges: Record<string, string> = {
    Zubat: '#b1e6ff',
    Golbat: '#b1e6ff',
    Sableye: '#d5baff',
    Scyther: '#fff0af',
    Froslass: '#33345e',
    Snover: '#33345e',
    Wingull: '#243e66',
    Pelipper: '#243e66',
    Magmar: '#321934',
    Magcargo: '#351b2a',
    Slugma: '#351b2a',
    Haunter: '#f2caff',
    Gastly: '#f2caff',
    Duskull: '#f2caff',
    DuskullAttack: '#f2caff',
  };
  for (const key of scene.textures.getTextureKeys()) {
    const color = key.startsWith('Umbreon-') ? '#c5c6fd' : edges[key];
    if (!color) continue;
    const texture = scene.textures.get(key);
    const source = texture.getSourceImage() as HTMLImageElement;
    const { width: frameWidth, height: frameHeight } = texture.get(0);
    const dst = scene.textures.createCanvas(key + '-rim', source.width, source.height)!;
    const g = dst.getContext();
    for (let x = 0; x < source.width; x += frameWidth) {
      for (let y = 0; y < source.height; y += frameHeight) {
        g.save();
        g.beginPath();
        g.rect(x, y, frameWidth, frameHeight);
        g.clip();
        for (const [dx, dy] of [
          [-2, 0],
          [2, 0],
          [0, -2],
          [0, 2],
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          g.drawImage(source, x, y, frameWidth, frameHeight, x + dx, y + dy, frameWidth, frameHeight);
        }
        g.restore();
      }
    }
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.globalAlpha = 0.8;
    g.fillRect(0, 0, source.width, source.height);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.drawImage(source, 0, 0);
    dst.refresh();
    scene.textures.addSpriteSheet(dst.key, dst, { frameWidth, frameHeight });
    scene.textures.remove(key);
    scene.textures.renameTexture(dst.key, key);
  }
}
