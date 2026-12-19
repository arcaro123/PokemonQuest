import type { Difficulty } from '../enemies/roster';
import type { Platform } from '../levels/level1';
import { layout } from '../levels/layouts';
export const arena = (variant = 1): Platform[] => layout(11, variant);
export const bossHP = (d: Difficulty) => (d === 'facil' ? 11 : d === 'normal' ? 22 : 38);
export const thresholds = (d: Difficulty) =>
  d === 'facil' ? [0.5] : d === 'normal' ? [0.66, 0.33] : [0.75, 0.5, 0.25];
export function phaseFor(hp: number, max: number, d: Difficulty) {
  return 1 + thresholds(d).filter((t) => hp <= max * t).length;
}
export class BossHealth {
  hp: number;
  readonly max: number;
  phase = 1;
  flashUntil = 0;
  roarUntil = 0;
  deadAt: number | null = null;
  readonly difficulty: Difficulty;
  constructor(difficulty: Difficulty, remaining?: number) {
    this.difficulty = difficulty;
    this.max = bossHP(difficulty);
    this.hp =
      remaining !== undefined && Number.isInteger(remaining) && remaining > 0 && remaining <= this.max
        ? remaining
        : this.max;
    this.phase = phaseFor(this.hp, this.max, difficulty);
  }
  hit(damage: number, now: number) {
    if (this.deadAt !== null || now < this.roarUntil || damage <= 0) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.flashUntil = now + 250;
    if (this.hp === 0) this.deadAt = now;
    else {
      const phase = phaseFor(this.hp, this.max, this.difficulty);
      if (phase > this.phase) {
        this.phase = phase;
        this.roarUntil = now + 1600;
      }
    }
    return true;
  }
}
