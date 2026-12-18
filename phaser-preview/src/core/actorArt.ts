import type Phaser from 'phaser';

// The supplied PNGs have different transparent margins, even within a single run cycle.
// Cache a tightly fitted frame on the texture, leaving the original image untouched.
export function actorFrame(scene: Phaser.Scene, key: string) {
  const texture = scene.textures.get(key);
  if (!texture.has('content')) {
    const source = texture.getSourceImage() as HTMLImageElement;
    const { width, height } = source;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    let left = width,
      top = height,
      right = -1,
      bottom = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!pixels[(y * width + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < left) return '__BASE';
    texture.add('content', 0, left, top, right - left + 1, bottom - top + 1);
  }
  return 'content';
}

// The position and size of the Arcade body are in world units. Phaser expects
// offsets relative to the frame's top left, before the display scale is applied.
export function fitActor(
  sprite: Phaser.Physics.Arcade.Image | Phaser.Physics.Arcade.Sprite,
  height: number,
  bodyWidth: number,
  bodyHeight: number,
  footOffset: number,
) {
  const scale = height / sprite.height;
  sprite.setScale(scale).setOrigin(0.5, 1 - footOffset / height);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  body.updateBounds();
  body.setSize(bodyWidth / scale, bodyHeight / scale, false);
  // Arcade floors the scaled half sizes. For example, 22 can round down to
  // 21.999999999999996, shifting the collision center by a whole pixel.
  body.halfWidth = bodyWidth / 2;
  body.halfHeight = bodyHeight / 2;
  body.updateCenter();
  body.setOffset(
    sprite.displayOriginX - bodyWidth / (2 * scale),
    sprite.displayOriginY + (footOffset - bodyHeight) / scale,
  );
}
