import { worldHeight } from '../core/heights';
import type Phaser from 'phaser';
import type { CharacterDefinition, Pose } from './characters';
import { fitActor } from '../core/actorArt';

export const playerCell = 112;
const baseline = 104;

export function loadPlayer(scene: Phaser.Scene, member: CharacterDefinition) {
  const base = import.meta.env.BASE_URL + 'actors/players/' + member.name.toLowerCase() + '/';
  for (const pose of Object.keys(member.clips)) {
    scene.load.spritesheet(member.name + '-' + pose, base + pose + '.png', {
      frameWidth: playerCell,
      frameHeight: playerCell,
    });
  }
}

// Pose changes only replace the visual frame. Use the same game clock as the
// abilities, so that pausing a cast freezes the body, artwork and projectile.
export class PlayerPoses {
  private started = 0;
  private casting?: { pose: 'attack' | 'special'; at: number; until: number };
  constructor(
    private sprite: Phaser.Physics.Arcade.Sprite,
    private member: CharacterDefinition,
    hitbox: number,
  ) {
    this.select(member, hitbox);
  }
  select(member: CharacterDefinition, hitbox: number) {
    this.member = member;
    this.reset();
    fitActor(this.sprite, worldHeight(member.name) / 84, hitbox, hitbox, 15, baseline);
  }
  reset() {
    this.casting = undefined;
    this.sprite.setTexture(this.member.name + '-idle', 0);
  }
  cast(pose: 'attack' | 'special', now: number) {
    const clip = this.member.clips[pose];
    this.casting = { pose, at: now, until: now + clip.ms * clip.frames.length };
  }
  update(now: number, crouching: boolean, air: boolean, moving: boolean) {
    const clips = this.member.clips;
    if (this.casting && now >= this.casting.until) this.casting = undefined;
    const pose: Pose = crouching ? 'duck' : (this.casting?.pose ?? (air ? 'jump' : moving ? 'run' : 'idle'));
    const key = this.member.name + '-' + pose;
    const clip = clips[pose];
    if (this.sprite.texture.key !== key) {
      this.sprite.setTexture(key, 0);
      this.started = now;
    }
    const age = now - (this.casting?.at ?? this.started);
    const step = Math.max(0, Math.floor(age / clip.ms));
    const hold = pose === 'jump' || pose === 'attack' || pose === 'special';
    const index = hold ? Math.min(step, clip.frames.length - 1) : step % clip.frames.length;
    const frame = clip.frames[index];
    if (Number(this.sprite.frame.name) !== frame) this.sprite.setFrame(frame);
  }
}
