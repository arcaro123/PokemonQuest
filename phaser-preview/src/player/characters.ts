import type { CharacterName } from '../combat/attacks';

export type Pose = 'idle' | 'run' | 'duck' | 'jump' | 'attack' | 'special';
type Clip = { frames: readonly number[]; ms: number };
export interface CharacterDefinition {
  name: CharacterName;
  clips: Record<Pose, Clip>;
}
const full = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const arrivals = {
  duck: { frames: [0], ms: 1 },
  idle: { frames: full.slice(0, 8), ms: 145 },
  run: { frames: full.slice(1, 8), ms: 64 },
  jump: { frames: full, ms: 53 },
  attack: { frames: full, ms: 36 },
  special: { frames: full, ms: 51 },
};
const originals = {
  ...arrivals,
  idle: { frames: [0, 1, 2, 3, 4, 5, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8], ms: 125 },
  run: { frames: full.slice(0, 8), ms: 56 },
};
export const characters: Record<CharacterName, CharacterDefinition> = {
  Pikachu: { name: 'Pikachu', clips: originals },
  Jolteon: { name: 'Jolteon', clips: originals },
  Flareon: { name: 'Flareon', clips: originals },
  Vaporeon: {
    name: 'Vaporeon',
    clips: { ...arrivals, jump: { frames: [5, 6, 7, 8], ms: 85 }, run: { frames: full.slice(1, 7), ms: 68 } },
  },
  Leafeon: { name: 'Leafeon', clips: { ...arrivals, jump: { frames: [4, 5, 6, 7, 8], ms: 72 } } },
  Umbreon: { name: 'Umbreon', clips: arrivals },
};
export function selectCharacter(value: string | null): CharacterDefinition {
  return (
    Object.values(characters).find((c) => c.name.toLowerCase() === value?.toLowerCase()) ?? characters.Pikachu
  );
}
