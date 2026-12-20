import Phaser from 'phaser';
import type { Platform } from './level1';
import { CrumbleState, dynamicShelves, shelfVelocity, supportedBy, type DynamicShelf } from './dynamicPlatformModel';
import { overlaps } from './regional';

interface Ledge {
  spec: DynamicShelf;
  image: Phaser.Physics.Arcade.Image;
  body: Phaser.Physics.Arcade.Body;
  crumble?: CrumbleState;
}

function texture(scene: Phaser.Scene, spec: DynamicShelf): string {
  const { width: w, height: h, kind } = spec;
  const key = `expedition-${kind}-${w}`;
  if (scene.textures.exists(key)) return key;
  const art = scene.make.graphics({ x: 0, y: 0 }, false);
  const moving = kind === 'moving';
  art.fillStyle(moving ? 0x25445d : 0x674044).fillRoundedRect(0, 0, w, h, 5);
  art.lineStyle(2, moving ? 0x7aeaf6 : 0xffc291).strokeRoundedRect(1, 1, w - 2, h - 2, 4);
  for (const x of [w / 4, w / 2, 3 * w / 4]) {
    if (moving) {
      art.lineStyle(2, 0xbaf6ff).lineBetween(x - 5, h / 2, x + 5, h / 2);
      art.lineBetween(x - 5, h / 2, x - 2, h / 2 - 3);
      art.lineBetween(x + 5, h / 2, x + 2, h / 2 + 3);
    } else {
      art.lineStyle(2, 0x48232e).lineBetween(x - 2, 2, x + 2, 7);
      art.lineBetween(x + 2, 7, x - 1, 11);
      art.lineBetween(x - 1, 11, x + 1, 14);
    }
  }
  art.generateTexture(key, w, h);
  art.destroy();
  return key;
}

export class DynamicPlatforms {
  private ledges: Ledge[] = [];
  private start?: number;
  private now = 0;
  constructor(
    scene: Phaser.Scene,
    level: number,
    variant: number,
    private player: Phaser.Physics.Arcade.Sprite,
    private droppingFrom: () => number | undefined,
  ) {
    for (const spec of dynamicShelves(level, variant)) {
      const image = scene.physics.add.image(spec.x + spec.width / 2, spec.y + spec.height / 2, texture(scene, spec));
      image.setDepth(1);
      const body = image.body as Phaser.Physics.Arcade.Body;
      // Arcade transfers an immovable moving collider's horizontal delta to riders.
      body.setAllowGravity(false).setImmovable(true).setFrictionX(1);
      body.checkCollision.left = body.checkCollision.right = body.checkCollision.down = false;
      const crumble = spec.kind === 'crumbling' ? new CrumbleState(spec.warning, spec.respawn) : undefined;
      if (crumble) body.moves = false;
      this.ledges.push({ spec, image, body, crumble });
      scene.physics.add.collider(
        player, image,
        () => crumble?.land(this.now),
        () => {
          const b = player.body as Phaser.Physics.Arcade.Body;
          const dropped = this.droppingFrom();
          return body.enable && b.velocity.y >= 0 && b.prev.y + b.height <= body.y + 8
            && (dropped === undefined || Math.abs(body.y - dropped) > 1);
        },
      );
    }
  }
  private bounds(body: Phaser.Physics.Arcade.Body): Platform {
    return { x: body.x, y: body.y, width: body.width, height: body.height };
  }
  supportingShelf(): Platform | undefined {
    const player = this.player.body as Phaser.Physics.Arcade.Body;
    return this.ledges.filter((p) => p.body.enable).map((p) => this.bounds(p.body))
      .find((p) => supportedBy(player, p));
  }
  update(now: number) {
    this.now = now;
    this.start ??= now;
    for (const { spec, image, body, crumble } of this.ledges) {
      if (spec.kind === 'moving') {
        body.setVelocityX(shelfVelocity(spec, now - this.start, body.center.x));
      } else if (crumble) {
        const player = this.player.body as Phaser.Physics.Arcade.Body;
        const phase = crumble.update(now, player.enable && overlaps(this.bounds(player), this.bounds(body)));
        const solid = phase !== 'gone';
        body.enable = solid;
        image.setVisible(solid);
        if (phase === 'warning') image.setTint(0xff9a73).setAlpha(Math.sin(now / 70) > 0 ? 1 : 0.57);
        else image.clearTint().setAlpha(1);
      }
    }
  }
}
