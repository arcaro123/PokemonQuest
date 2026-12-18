import { existsSync } from 'node:fs';
import { it, expect } from 'vitest';
import { enemyScale, loadEnemies, speciesFor, spirits, type Species } from '../src/enemies/appearance';
import { enemyArt, type EnemyArtKey } from '../src/enemies/art';
import { enemySpawns, type EnemyKind, type EnemySpawn } from '../src/enemies/roster';
import { regionalPlatforms } from '../src/levels/regional';

function loadedAt(level: number, spawns: EnemySpawn[]) {
  const keys = new Set<EnemyArtKey>();
  const scene = {
    load: {
      spritesheet(key: EnemyArtKey) {
        keys.add(key);
      },
    },
  } as unknown as Parameters<typeof loadEnemies>[0];
  loadEnemies(scene, level, spawns);
  return keys;
}

it('loads every encountered species, plus the attack and defeat clips wherever Duskull appears', () => {
  const roster = new Set<Species>();
  for (let level = 1; level <= 11; level++) {
    for (const difficulty of ['facil', 'normal', 'dificil'] as const) {
      const spawns = level === 11 ? [] : enemySpawns(level, regionalPlatforms(level), difficulty);
      const members =
        level === 11 ? spirits : spawns.map((spawn, index) => speciesFor(level, spawn.kind, index));
      const required = new Set<EnemyArtKey>(members);
      if (required.has('Duskull')) {
        required.add('DuskullAttack');
        required.add('DuskullDefeat');
      }
      expect(loadedAt(level, spawns)).toEqual(required);
      members.forEach((name) => roster.add(name));
    }
  }
  expect(roster).toEqual(
    new Set([
      'Beedrill',
      'Butterfree',
      'Scyther',
      'Wingull',
      'Pelipper',
      'Krabby',
      'Zubat',
      'Golbat',
      'Sableye',
      'Snover',
      'Delibird',
      'Froslass',
      'Slugma',
      'Magcargo',
      'Magmar',
      'Gastly',
      'Haunter',
      'Duskull',
    ]),
  );
  for (const { file } of Object.values(enemyArt)) {
    expect(existsSync('public/' + file), file).toBe(true);
  }
  expect(enemyArt.Krabby.frames).toBe(1);
  expect(enemyArt.Magmar.frames).toBe(9);
});

it('enlarges the four enemy roles, fitting exceptionally wide silhouettes without distortion', () => {
  const targets: [Species, EnemyKind, number][] = [
    ['Butterfree', 'sine', 54],
    ['Scyther', 'patrol', 64],
    ['Golbat', 'chaser', 58],
    ['Sableye', 'ground_chaser', 98],
  ];
  for (const [species, kind, height] of targets) {
    expect(enemyArt[species].visibleHeight * enemyScale(species, kind)).toBeCloseTo(height);
  }
  expect(enemyArt.Wingull.visibleWidth * enemyScale('Wingull', 'sine')).toBeCloseTo(95);
  expect(enemyArt.Krabby.visibleWidth * enemyScale('Krabby', 'ground_chaser')).toBeCloseTo(132);
});
