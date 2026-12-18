import {afterEach, describe, expect, it, vi} from 'vitest';
import {eliminate, emptySave, readSave, saveKey, writeSave, type Save} from '../src/save/profile';

function campaign(): Save {
  const save = emptySave();
  save.run = {level: 4, variant: 2, deaths: 1, difficulty: 'normal', character: 'Jolteon'};
  save.points = 35;
  save.upgrades.Pikachu = {cua: 2};
  save.records['3_normal'] = 7.5;
  save.medals.facil.completed = true;
  return save;
}

function storage(initial?: unknown) {
  const values = new Map<string, string>();
  if (initial) values.set(saveKey, JSON.stringify(initial));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value)
  });
}
afterEach(() => vi.unstubAllGlobals());

describe('campaign reserves', () => {
  it('keeps the fallen out across levels and ends only the run after the last teammate', () => {
    storage();
    const save = campaign();
    expect(eliminate(save, 8)).toEqual(['Pikachu', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon']);
    expect(save.run).toEqual({...campaign().run, character: 'Pikachu', fallen: ['Jolteon']});
    save.run!.level++;
    expect(writeSave(save)).toBe(true);
    const resumed = readSave();
    expect(eliminate(resumed)).toEqual(['Flareon', 'Vaporeon', 'Leafeon', 'Umbreon']);
    expect(resumed.run).toMatchObject({
      level: 5, variant: 2, deaths: 1, character: 'Flareon', fallen: ['Jolteon', 'Pikachu']
    });
    expect(eliminate(resumed)).toEqual(['Vaporeon', 'Leafeon', 'Umbreon']);
    expect(eliminate(resumed)).toEqual(['Leafeon', 'Umbreon']);
    expect(eliminate(resumed)).toEqual(['Umbreon']);
    expect(writeSave(resumed)).toBe(true);
    expect(readSave().run).toMatchObject({
      character: 'Umbreon', fallen: ['Jolteon', 'Pikachu', 'Flareon', 'Vaporeon', 'Leafeon']
    });
    expect(eliminate(resumed)).toEqual([]);
    expect(eliminate(resumed)).toEqual([]);
    expect(resumed).toEqual({...campaign(), run: null});
  });

  it('discards duplicates, unknown names, malformed lists and the active member', () => {
    const run = campaign().run;
    storage({run: {...run, fallen: ['Pikachu', 'Jolteon', 'Pikachu', 'Umbreon', 'unknown', '__proto__', null, ['Flareon']]}});
    expect(readSave().run).toEqual({...run, fallen: ['Pikachu', 'Umbreon']});
    storage({run: {...run, fallen: 'Pikachu', bossHp: 1}});
    expect(readSave().run).toEqual(run);
  });

  it.each([['facil', 11], ['normal', 22], ['dificil', 38]] as const)(
    'restores only positive whole boss HP up to the %s limit',
    (difficulty, max) => {
      storage();
      const save = campaign();
      save.run = {...save.run!, level: 11, difficulty};
      expect(eliminate(save, max)).toEqual(['Pikachu', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon']);
      expect(writeSave(save)).toBe(true);
      const resumed = readSave();
      expect(resumed.run?.bossHp).toBe(max);
      expect(eliminate(resumed, 1)).toEqual(['Flareon', 'Vaporeon', 'Leafeon', 'Umbreon']);
      expect(writeSave(resumed)).toBe(true);
      expect(readSave().run?.bossHp).toBe(1);
      for (const bossHp of [0, -1, 1.5, max + 1, '2', null]) {
        storage({run: {...save.run, bossHp}});
        expect(readSave().run?.bossHp).toBeUndefined();
      }
      eliminate(save, max + 1);
      expect(save.run.bossHp).toBeUndefined();
    }
  );
});
