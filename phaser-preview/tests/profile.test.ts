import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  awardMedal, bestTime, emptySave, LevelRewards, purchase, rank,
  readSave, submitRecord, upgrades, writeSave
} from '../src/save/profile';
import type {CharacterName} from '../src/combat/attacks';

const key = 'pokemonquest-phaser-v1';
function storage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (id: string) => values.get(id) ?? null,
    setItem: (id: string, value: string) => values.set(id, value)
  });
  return values;
}
afterEach(() => vi.unstubAllGlobals());

describe('shop', () => {
  it('uses the original round-to-even prices and limits every purchase to its own ranks', () => {
    const save = emptySave();
    expect(upgrades.Jolteon[0].costs).toEqual([12, 25, 38]);
    expect(upgrades.Jolteon[2].costs).toEqual([18, 35]);
    expect(purchase(save, 'Pikachu', 'cua')).toBe(false);
    expect(purchase(save, 'Jolteon', 'cua')).toBe(false);
    for (const character of Object.keys(upgrades) as CharacterName[]) {
      for (const item of upgrades[character]) {
        for (const [index, cost] of item.costs.entries()) {
          save.points = cost - 1;
          expect(purchase(save, character, item.id)).toBe(false);
          expect(save.points).toBe(cost - 1);
          save.points++;
          expect(purchase(save, character, item.id)).toBe(true);
          expect(save.points).toBe(0);
          expect(rank(save, character, item.id)).toBe(index + 1);
        }
        save.points = 500;
        expect(purchase(save, character, item.id)).toBe(false);
        expect(save.points).toBe(500);
      }
    }
    storage();
    expect(writeSave(save)).toBe(true);
    expect(readSave()).toEqual(save);
  });
});

describe('level rewards', () => {
  it('credits the 3rd and subsequent fast pickups and resets after a gap', () => {
    const save = emptySave();
    const rewards = new LevelRewards();
    expect([0, 1500, 3000, 3120, 4621].map(ms => rewards.collect(save, 5, 'Pikachu', ms))).toEqual([1, 1, 2, 2, 1]);
    expect(rewards.combo).toBe(1);
    expect(rewards.points).toBe(7);
    expect(save.points).toBe(0);
    expect(rewards.bank(save)).toBe(7);
    expect(rewards.bank(save)).toBe(0);
    expect(save.points).toBe(7);
  });

  it('adds personal bonuses to higher-level rewards and discards failed attempts', () => {
    const save = emptySave();
    save.upgrades.Pikachu = {punts_extra: 2};
    const failed = new LevelRewards();
    expect(failed.collect(save, 6, 'Pikachu', 100)).toBe(4);
    const retry = new LevelRewards();
    expect(retry.collect(save, 6, 'Jolteon', 150)).toBe(2);
    expect(retry.collect(save, 11, 'Jolteon', 200)).toBe(0);
    retry.bank(save);
    expect(save.points).toBe(2);
  });
});

describe('campaign', () => {
  it('keeps the active run when a medal request has the wrong level or difficulty', () => {
    const save = emptySave();
    expect(awardMedal(save, 'dificil')).toBe(false);
    save.run = {level: 10, deaths: 0, character: 'Pikachu', difficulty: 'normal'};
    expect(awardMedal(save, 'normal')).toBe(false);
    save.run.level = 11;
    expect(awardMedal(save, 'dificil')).toBe(false);
    expect(save.run.level).toBe(11);
    expect(save.medals).toEqual(emptySave().medals);
  });

  it('retains the best medal after retries, restores deaths and does not award twice', () => {
    storage();
    for (const difficulty of ['facil', 'normal', 'dificil'] as const) {
      for (const [deaths, top] of [[1, false], [0, true], [2, true]] as const) {
        const save = readSave();
        save.run = {level: 11, variant: 2, deaths, character: 'Pikachu', difficulty};
        writeSave(save);
        const resumed = readSave();
        expect(resumed.run).toEqual(save.run);
        expect(awardMedal(resumed, difficulty)).toBe(true);
        expect(resumed.run).toBeNull();
        expect(resumed.medals[difficulty]).toEqual({completed: true, noDeaths: top});
        expect(awardMedal(resumed, difficulty)).toBe(false);
        writeSave(resumed);
      }
    }
    expect(Object.values(readSave().medals).every(m => m.completed && m.noDeaths)).toBe(true);
  });

  it('stores the shortest time at centisecond precision per difficulty, including the final level', () => {
    const save = emptySave();
    expect(submitRecord(save, 10, 'normal', 12.349)).toEqual({best: 12.35, isRecord: true});
    expect(submitRecord(save, 10, 'normal', 12.346)).toEqual({best: 12.35, isRecord: false});
    expect(submitRecord(save, 10, 'normal', 0).isRecord).toBe(false);
    expect(submitRecord(save, 10, 'normal', 11.1).isRecord).toBe(true);
    expect(submitRecord(save, 11, 'normal', 49).isRecord).toBe(true);
    expect(submitRecord(save, 11, 'dificil', 75).isRecord).toBe(true);
    expect(submitRecord(save, 12, 'normal', 2).isRecord).toBe(false);
    storage();
    writeSave(save);
    const restored = readSave();
    expect(bestTime(restored, 10, 'normal')).toBe(11.1);
    expect(bestTime(restored, 11, 'normal')).toBe(49);
    expect(bestTime(restored, 11, 'dificil')).toBe(75);
    expect(bestTime(restored, 11, 'facil')).toBeUndefined();
  });
});

describe('persistence', () => {
  it('resumes pre-records Phaser v1 runs ahead of Python data, even with no variant', () => {
    const run = {level: 4, deaths: 1, difficulty: 'facil', character: 'Flareon'};
    storage({
      [key]: JSON.stringify({points: 0, run, upgrades: {Flareon: {foc: 2}}}),
      pokequest_save_visual: '{"points":25}'
    });
    expect(readSave()).toEqual({...emptySave(), run, upgrades: {Flareon: {foc: 2}}});
  });

  it('imports visual Python data only into an absent Phaser profile and never edits the original', () => {
    const legacy = {
      pokequest_save_visual: JSON.stringify({points: 25, upgrades: {Pikachu: {cua: 1}, unavailable: {unknown: 1}}}),
      pokequest_records_visual: JSON.stringify({'3': 21, boss_normal: 45.3, boss: 84}),
      pokequest_medals_visual: JSON.stringify({facil: {completed: true, no_deaths: true}}),
      pokequest_save: JSON.stringify({points: 130})
    };
    const values = storage(legacy);
    const save = readSave();
    expect(save.points).toBe(25);
    expect(save.upgrades).toEqual({Pikachu: {cua: 1}});
    expect(bestTime(save, 3, 'dificil')).toBe(21);
    expect(bestTime(save, 11, 'normal')).toBe(45.3);
    expect(bestTime(save, 11, 'dificil')).toBe(84);
    expect(save.medals.facil).toEqual({completed: true, noDeaths: true});
    expect(values.has(key)).toBe(false);
    expect(purchase(save, 'Jolteon', 'plasma')).toBe(true);
    expect(writeSave(save)).toBe(true);
    expect(readSave().points).toBe(0);
    for (const [id, value] of Object.entries(legacy)) expect(values.get(id)).toBe(value);
  });

  it('falls back to the classic save when no visual data exists and tolerates invalid record JSON', () => {
    storage({pokequest_save: '{"points":6}', pokequest_records: '{', pokequest_medals: '{"normal":{"completed":true}}'});
    const save = readSave();
    expect(save.points).toBe(6);
    expect(save.medals.normal).toEqual({completed: true, noDeaths: false});
    expect(save.records).toEqual({});
  });

  it('retains valid fields while ignoring corrupt or unrecognized data', () => {
    storage({[key]: JSON.stringify({
      points: -1, muted: true,
      upgrades: {Jolteon: {imant: 3, plasma: 4, velocitat: -1, planeig: '1', other: 1}},
      medals: {normal: {completed: false, noDeaths: true}},
      records: {boss_facil: 3.9, '4': -1, '12': 1, '3': 1e308, fake: 2},
      run: {level: 4, deaths: 2, character: ['Jolteon'], difficulty: 'normal'}
    })});
    expect(readSave()).toEqual({
      ...emptySave(), muted: true, upgrades: {Jolteon: {imant: 3}}, records: {boss_facil: 3.9}
    });
  });

  it('uses a fresh profile for invalid JSON and reports blocked storage', () => {
    storage({[key]: '{'});
    expect(readSave()).toEqual(emptySave());
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('Access denied'); },
      setItem() { throw new Error('Quota exceeded'); }
    });
    expect(readSave()).toEqual(emptySave());
    expect(writeSave(emptySave())).toBe(false);
  });
});
