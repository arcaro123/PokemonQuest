import type Phaser from 'phaser';

// The position and size of the Arcade body are in world units. Phaser expects
// offsets relative to the frame's top left, before the display scale is applied.
export function fitActor(
  sprite: Phaser.Physics.Arcade.Image | Phaser.Physics.Arcade.Sprite,
  scale: number,
  bodyWidth: number,
  bodyHeight: number,
  footOffset: number,
  baseline: number,
  visualOffset = footOffset,
) {
  sprite.setScale(scale).setOrigin(0.5, (baseline - visualOffset / scale) / sprite.height);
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
