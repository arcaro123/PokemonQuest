import type { CharacterName } from '../combat/attacks';
export interface CharacterDefinition {
  name: CharacterName;
  idle: string;
  run: readonly [string, string];
  duck?: string;
  size: number;
}
export const characters: Record<CharacterName, CharacterDefinition> = {
  Pikachu: {
    name: 'Pikachu',
    idle: 'pikachu.png',
    run: ['pikachu_corre13.png', 'pikachu_corre23.png'],
    duck: 'baix.png',
    size: 60,
  },
  Jolteon: {
    name: 'Jolteon',
    idle: 'jolteon.png',
    run: ['jolteon_corre1.png', 'jolteon_corre2.png'],
    size: 60,
  },
  Flareon: {
    name: 'Flareon',
    idle: 'flareon.png',
    run: ['flareon_corre1.png', 'flareon_corre2.png'],
    size: 60,
  },
};
export const planned = ['Pikachu', 'Jolteon', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon'] as const;
export function selectCharacter(value: string | null): CharacterDefinition {
  return (
    Object.values(characters).find((c) => c.name.toLowerCase() === value?.toLowerCase()) ?? characters.Pikachu
  );
}
