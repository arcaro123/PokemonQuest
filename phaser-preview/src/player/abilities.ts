import type { Save } from '../save/profile';
import { DODGE_UPGRADE_ID, rank, specialId } from '../save/profile';
import type { CharacterName } from '../combat/attacks';

/** Convert the original 60 Hz movement values into Arcade units per second. */
export function abilities(profile: Save | null, character: CharacterName) {
  const level = (id: string) => (profile ? rank(profile, character, id) : 0);
  return {
    speed: 60 * (6 + level('velocitat')),
    jumps: 2 + level('triple_salt'),
    jump: -60 * (14 + level('salt_alt')),
    airJump: -60 * (12 + 1.5 * level('doble_fort')),
    maxFall: 60 * (10 - 1.5 * level('planeig')),
    hitbox: 30 - 4 * level('cos_agil'),
    magnet: 15 * level('imant'),
    slow: level('enemics_lents'),
    lives: level('vida_extra'),
    dodge: level(DODGE_UPGRADE_ID) > 0,
    bounce: -60 * (14 + 2 * level('rebot')),
    bossBonus: level('mal_boss'),
    special: level(specialId[character]),
  };
}
