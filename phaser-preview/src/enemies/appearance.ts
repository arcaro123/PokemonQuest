import type Phaser from 'phaser';
import { fitActor } from '../core/actorArt';
import { enemyArt, type EnemyArtKey } from './art';
import type { EnemyKind, EnemySpawn } from './roster';

export type Species = Exclude<EnemyArtKey, 'DuskullDefeat' | 'DuskullAttack'>;
export const enemyHeight: Record<EnemyKind, number> = {
  sine: 54,
  patrol: 64,
  chaser: 58,
  ground_chaser: 98,
};
export const spirits = ['Duskull', 'Haunter', 'Gastly'] as const;

// Pick the artwork separately from the route generator. The same seed gives
// the same platform, encounter and pickup positions as before.
export function speciesFor(level: number, kind: EnemyKind, index: number): Species {
  const flying = kind === 'sine';
  if (level <= 2) {
    if (flying) return (level + index) % 2 === 0 ? 'Butterfree' : 'Beedrill';
    return index === 0 ? 'Scyther' : level === 1 ? 'Beedrill' : 'Butterfree';
  }
  if (level <= 4) return kind === 'ground_chaser' ? 'Krabby' : flying ? 'Wingull' : 'Pelipper';
  if (level <= 6)
    return kind === 'ground_chaser' ? 'Sableye' : flying && index % 2 === 0 ? 'Zubat' : 'Golbat';
  if (level <= 8) return flying ? 'Froslass' : index % 2 === 0 ? 'Snover' : 'Delibird';
  // The ghosts foreshadow the final summons. Keep the three volcanic walkers on ledges.
  if (flying) return spirits[(level + index) % 3];
  if (kind === 'chaser') return 'Magmar';
  return index % 3 === 0 ? 'Magmar' : index === 1 ? 'Magcargo' : 'Slugma';
}

export function loadEnemies(scene: Phaser.Scene, level: number, spawns: EnemySpawn[]) {
  const keys = new Set<EnemyArtKey>(
    level === 11 ? spirits : spawns.map((q, i) => speciesFor(level, q.kind, i)),
  );
  if (keys.has('Duskull')) {
    keys.add('DuskullAttack');
    keys.add('DuskullDefeat');
  }
  for (const key of keys) {
    const { file, frameWidth, frameHeight } = enemyArt[key];
    scene.load.spritesheet(key, import.meta.env.BASE_URL + file, { frameWidth, frameHeight });
  }
}

export function enemyScale(species: Species, kind: EnemyKind) {
  const art = enemyArt[species];
  const maxWidth = kind === 'ground_chaser' ? 132 : 95;
  return Math.min(enemyHeight[kind] / art.visibleHeight, maxWidth / art.visibleWidth);
}

export function createEnemy(scene: Phaser.Scene, spawn: EnemySpawn, species: Species) {
  const sprite = scene.physics.add.image(spawn.x, spawn.y, species, 0).setDepth(4.5);
  const scale = enemyScale(species, spawn.kind);
  const grounded = walks(species);
  // Patrol routes start 6px above the surface. Ground creatures use that
  // space for their feet without stretching their existing damage area.
  const feet = spawn.height / 2 + (grounded && spawn.kind !== 'ground_chaser' ? 6 : 0);
  fitActor(
    sprite,
    scale,
    spawn.width,
    spawn.height,
    spawn.height / 2,
    enemyArt[species].frameHeight - 1,
    feet,
  );
  sprite.body!.updateFromGameObject();
  return sprite;
}

export function walks(species: Species) {
  return (
    species === 'Scyther' ||
    species === 'Krabby' ||
    species === 'Sableye' ||
    species === 'Snover' ||
    species === 'Delibird' ||
    species === 'Magmar' ||
    species === 'Magcargo' ||
    species === 'Slugma'
  );
}

export function animateEnemy(
  sprite: Phaser.GameObjects.Image,
  species: Species,
  direction: number,
  age: number,
  near: boolean,
) {
  const art = enemyArt[species];
  sprite.setFlipX(direction * art.facing < 0);
  if (art.frames === 1) return;
  const attack = species === 'Duskull' && near;
  const key = attack ? 'DuskullAttack' : species;
  const tick = Math.floor(age / (attack ? 66 : 95));
  // Reverse the last half of the cave runner's cycle to avoid a pose jump.
  const frame = species === 'Sableye' ? 8 - Math.abs(8 - (tick % 16)) : tick % art.frames;
  if (sprite.texture.key !== key) sprite.setTexture(key, frame);
  else if (Number(sprite.frame.name) !== frame) sprite.setFrame(frame);
}

export function fadeSpirit(sprite: Phaser.GameObjects.Image) {
  if (sprite.texture.key !== 'Duskull' && sprite.texture.key !== 'DuskullAttack') return;
  const scene = sprite.scene;
  const ghost = scene.add
    .sprite(sprite.x, sprite.y, 'DuskullDefeat', 0)
    .setOrigin(sprite.originX, sprite.originY)
    .setScale(sprite.scaleX)
    .setFlipX(sprite.flipX)
    .setDepth(sprite.depth);
  if (!scene.anims.exists('spirit-defeat')) {
    scene.anims.create({
      key: 'spirit-defeat',
      frames: scene.anims.generateFrameNumbers('DuskullDefeat', { start: 0, end: 8 }),
      frameRate: 21,
    });
  }
  ghost.once('animationcomplete', () => ghost.destroy());
  ghost.play('spirit-defeat');
}
