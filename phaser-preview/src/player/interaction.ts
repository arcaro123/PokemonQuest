import Phaser from 'phaser';

// Gate entry and arena ledge reactivation have always used the same 40px
// interaction area, regardless of dodge upgrades or the current animation.
export function interactionArea(player: Phaser.Physics.Arcade.Sprite) {
  return new Phaser.Geom.Rectangle(player.x - 20, player.y - 20, 40, 40);
}
