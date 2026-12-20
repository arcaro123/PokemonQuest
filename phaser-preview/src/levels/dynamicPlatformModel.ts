import type { Platform } from './level1';
import { HUD_RESERVED, overlaps, regionalPlatforms } from './regional';

interface Mover extends Platform {
  kind: 'moving';
  amplitude: number;
  period: number;
}
interface Crumbler extends Platform {
  kind: 'crumbling';
  warning: number;
  respawn: number;
}
export type DynamicShelf = Mover | Crumbler;
export const supportedBy = (body: { x: number; y: number; width: number; height: number }, shelf: Platform) =>
  Math.abs(body.y + body.height - shelf.y) <= 2 && body.x < shelf.x + shelf.width && body.x + body.width > shelf.x;

export function dynamicShelves(level: number, variant: number): DynamicShelf[] {
  if (level < 5 || level > 10) return [];
  const platforms = regionalPlatforms(level, variant);
  const grounds = platforms.filter((p) => p.height >= 50);
  // Supplemental shelves only: no mandatory pickup, spawn, exit or existing ledge changes.
  const excluded = [
    ...platforms,
    ...HUD_RESERVED,
    { x: 0, y: 545, width: 170, height: 175 },
    { x: 874, y: 490, width: 150, height: 230 },
  ];
  const result: DynamicShelf[] = [];
  const add = (kind: DynamicShelf['kind']) => {
    const amplitude = kind === 'moving' ? 23 + (level - 5) * 5 : 0;
    const width = kind === 'moving' ? 104 - (level - 5) * 4 : 94 - (level - 7) * 6;
    const height = 16;
    const candidates = kind === 'moving' ? [550, 574, 520, 460, 604, 486, 515, 504] : [484, 452, 524, 562, 588, 408];
    const starts = variant % 2 ? [...grounds].reverse() : grounds;
    for (const y of candidates) for (const g of starts) {
      // The centre always stays over a solid island, so falling is recoverable.
      for (const center of [0.5, 0.3, 0.7, 0.24, 0.76, 0.4, 0.6].map((bias) => Math.round(g.x + g.width * bias))) {
        const x = center - Math.floor(width / 2);
        if (x - amplitude < 5 || x + width + amplitude > 1019) continue;
        if (center - amplitude < g.x + 14 || center + amplitude > g.x + g.width - 14) continue;
        if (g.y - y < 70 || g.y - y > 172) continue;
        const sweep = { x: x - amplitude - 8, y: y - 10, width: width + 2 * amplitude + 16, height: height + 21 };
        if (excluded.some((p) => overlaps(p, sweep))) continue;
        const base = { x, y, width, height };
        result.push(kind === 'moving'
          ? { ...base, kind, amplitude, period: 4200 - (level - 5) * 260 }
          : { ...base, kind, warning: 1130 - (level - 7) * 130, respawn: 2200 });
        excluded.push(sweep);
        return;
      }
    }
  };
  add('moving');
  if (level >= 7) add('crumbling');
  return result;
}

export function shelfVelocity(shelf: Mover, elapsed: number, actualCenter: number): number {
  const phase = elapsed * 2 * Math.PI / shelf.period;
  const desired = shelf.x + shelf.width / 2 + shelf.amplitude * Math.sin(phase);
  const feedForward = 1000 * shelf.amplitude * Math.cos(phase) * 2 * Math.PI / shelf.period;
  return Math.max(-180, Math.min(180, feedForward + (desired - actualCenter) * 12));
}
export type CrumblePhase = 'intact' | 'warning' | 'gone';
export class CrumbleState {
  phase: CrumblePhase = 'intact';
  private changesAt = 0;
  constructor(private warning: number, private respawn: number) {}
  land(now: number) {
    if (this.phase !== 'intact') return;
    this.phase = 'warning';
    this.changesAt = now + this.warning;
  }
  update(now: number, overlapping: boolean) {
    if (this.phase === 'warning' && now >= this.changesAt) {
      this.phase = 'gone';
      this.changesAt = now + this.respawn;
    } else if (this.phase === 'gone' && now >= this.changesAt && !overlapping) {
      this.phase = 'intact';
    }
    return this.phase;
  }
}
