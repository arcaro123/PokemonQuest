export type CharacterName = 'Pikachu' | 'Jolteon' | 'Flareon' | 'Vaporeon' | 'Leafeon' | 'Umbreon';

export interface Attack {
  kind: string;
  width: number;
  height: number;
  speed: number;
  lifeMs: number;
  damage: number;
  pierce: boolean;
  follow: boolean;
  splash: number;
  cooldown: number;
  color: number;
}

const base = (
  kind: string,
  width: number,
  height: number,
  speed: number,
  frames: number,
  color: number,
): Attack => ({
  kind,
  width,
  height,
  speed: speed * 60,
  lifeMs: (frames * 1000) / 60,
  damage: 1,
  pierce: false,
  follow: false,
  splash: 0,
  cooldown: 800,
  color,
});

export function basic(name: CharacterName): Attack {
  switch (name) {
    case 'Pikachu':
      return base('spark', 28, 18, 13, 45, 0xffe628);
    case 'Jolteon':
      return base('needle', 34, 14, 17, 40, 0x78c8ff);
    case 'Flareon':
      return base('ember', 24, 24, 8, 55, 0xff781e);
    case 'Vaporeon':
      return base('bubble', 26, 26, 11, 50, 0x43e1ff);
    case 'Leafeon':
      return base('leaf', 32, 18, 16, 40, 0x99ec54);
    case 'Umbreon':
      return base('shade', 30, 22, 12, 45, 0xc98bff);
  }
}

export function special(name: CharacterName, level: number): Attack | null {
  if (!Number.isInteger(level) || level < 1 || level > 3) return null;
  const i = level - 1;
  switch (name) {
    case 'Pikachu':
      return {
        ...base('bolt', 220 + 60 * i, 54, 0, 16, 0xffe628),
        damage: level,
        pierce: true,
        follow: true,
        cooldown: 1500 - 150 * i,
      };
    case 'Jolteon':
      return {
        ...base('ring', 34, 72, 14 + level, 70, 0x78c8ff),
        damage: [1, 1, 2][i],
        pierce: true,
        cooldown: 1300 - 150 * i,
      };
    case 'Flareon':
      return {
        ...base('fire', 26 + 4 * level, 26 + 4 * level, 9, 80, 0xff781e),
        damage: [1, 2, 2][i],
        splash: [0, 70, 110][i],
        cooldown: 1700 - 150 * i,
      };
    case 'Vaporeon':
      return {
        ...base('wave', 44 + 6 * i, 58 + 10 * i, 9 + i, 66, 0x43e1ff),
        damage: [1, 2, 2][i],
        pierce: true,
        cooldown: 1550 - 150 * i,
      };
    case 'Leafeon':
      return {
        ...base('razor', 112 + 32 * i, 72, 0, 18, 0x99ec54),
        damage: level,
        pierce: true,
        follow: true,
        cooldown: 1350 - 150 * i,
      };
    case 'Umbreon':
      return {
        ...base('eclipse', 32 + 4 * i, 32 + 4 * i, 10, 58, 0xc98bff),
        damage: [1, 1, 2][i],
        splash: [45, 75, 100][i],
        cooldown: 1600 - 150 * i,
      };
  }
}

export function attackOrigin(px: number, py: number, dir: number, spec: Attack) {
  const offset = spec.follow
    ? 10 + spec.width / 2
    : ['ring', 'fire', 'wave', 'eclipse'].includes(spec.kind)
      ? 24
      : 20;
  return { x: px + dir * offset, y: py };
}

export function inSplash(x: number, y: number, otherX: number, otherY: number, radius: number) {
  return radius > 0 && Math.hypot(x - otherX, y - otherY) <= radius;
}
