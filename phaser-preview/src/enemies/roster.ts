import { overlaps, HUD_RESERVED } from '../levels/regional';
import type { Platform } from '../levels/level1';
import { speciesFor } from './appearance';
import { worldHeight } from '../core/heights';
import { enemyArt } from './art';

export type EnemyKind = 'patrol' | 'sine' | 'chaser' | 'ground_chaser';
export type Difficulty = 'facil' | 'normal' | 'dificil';
export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  left: number;
  right: number;
  phase: number;
}
const cycles: EnemyKind[][] = [
  ['patrol', 'sine'],
  ['sine', 'patrol'],
  ['sine', 'chaser', 'sine'],
  ['patrol', 'sine', 'chaser'],
  ['chaser', 'patrol', 'sine'],
  ['sine', 'chaser'],
];
export function difficultyFor(value: string | null): Difficulty {
  return value === 'facil' || value === 'dificil' ? value : 'normal';
}

export function enemyCount(level: number, d: Difficulty) {
  const count = [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7][level];
  return d === 'facil' ? Math.ceil(count / 2) : count + Number(d === 'dificil');
}

export function enemySpawns(level: number, platforms: Platform[], d: Difficulty): EnemySpawn[] {
  const region = Math.floor((level - 1) / 2);
  const ledges = platforms.filter((p) => p.height < 50);
  const count = enemyCount(level, d);
  const out: EnemySpawn[] = [];
  const reserved: Platform[] = [
    ...HUD_RESERVED,
    { x: 0, y: 558, width: 212, height: 162 },
    { x: 888, y: 475, width: 136, height: 245 },
  ];
  const clear = (box: Platform) => ![...reserved, ...platforms].some((p) => overlaps(box, p));
  const guard = level >= 4 && level <= 6;
  const occupied = new Set<Platform>();
  for (let i = 0; i < count; i++) {
    let kind = cycles[region][i % cycles[region].length];
    if (kind === 'chaser' && d !== 'dificil') kind = 'patrol';
    if (guard && i === count - 1) kind = 'ground_chaser';
    if (occupied.size >= Math.min(3, ledges.length - 1) && kind !== 'ground_chaser') kind = 'sine';
    const place = (role: EnemyKind): EnemySpawn | undefined => {
      const species = speciesFor(level, role, i);
      const h = worldHeight(species),
        w = Math.ceil((h * enemyArt[species].visibleWidth) / enemyArt[species].visibleHeight);
      const ground = role === 'ground_chaser';
      const width = Math.min(56, Math.max(26, Math.round(w * 0.57)));
      const height = Math.round(h * (ground ? 0.88 : 0.72));
      const hp = d === 'facil' ? (role === 'patrol' ? 2 : 1) : ground ? 4 : role === 'patrol' ? 3 : 2;
      const stats = { kind: role, width, height, hp, phase: i * 1.7 };
      if (role === 'sine') {
        // Keep the wings, bar and initial wave clear of other encounters.
        const amp = [30, 42, 26, 38, 22][region];
        for (const padding of [amp, 8, 0]) {
          for (let a = 0; a < 200; a++) {
            const x = 78 + ((a * 137 + level * 37 + i * 83 + 278) % 872),
              y = 182 + ((a * 71 + i * 53 + level * 19) % 308);
            if (level === 1 && i === 1 && (y > 275 || x < 360 || x > 780)) continue;
            const box = {
              x: x - w / 2 - 5,
              y: y - h / 2 - padding - 19,
              width: w + 10,
              height: h + 19 + padding * 2,
            };
            if (!clear(box)) continue;
            reserved.push({ x: box.x, y: y - h / 2 - 19, width: box.width, height: h + 19 });
            return { ...stats, x, y, left: w / 2, right: 1024 - w / 2 };
          }
        }
        return;
      }
      const surfaces = ground
        ? platforms.filter((p) => p.height >= 50 && p.x + p.width > 410).sort((a, b) => b.width - a.width)
        : ledges.map((_, j) => ledges[(level + i + j) % ledges.length]);
      for (const p of surfaces) {
        if (occupied.has(p)) continue;
        const left = Math.max(p.x + width / 2, ground ? 258 : 0);
        const right = Math.min(p.x + p.width - width / 2, ground ? 864 : 1024);
        if (right - left < 20) continue;
        const x = (left + right) / 2;
        const bottom = p.y - (ground ? 0 : 6);
        const box = { x: x - w / 2, y: bottom - h - 18, width: w, height: h + 18 };
        if (!clear(box)) continue;
        reserved.push(box);
        occupied.add(p);
        return { ...stats, x, y: bottom - height / 2, left, right };
      }
    };
    const spawn = place(kind) ?? place('sine');
    if (spawn) out.push(spawn);
  }
  return out;
}
