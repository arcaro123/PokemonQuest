import {it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import {selectCharacter,characters} from '../src/player/characters';

it('selects all six characters in shortcut order and falls back on invalid names',()=>{
  expect(Object.keys(characters)).toEqual(['Pikachu','Jolteon','Flareon','Vaporeon','Leafeon','Umbreon']);
  for(const name of Object.keys(characters)) expect(selectCharacter(name.toLowerCase()).name).toBe(name);
  expect(selectCharacter(null).name).toBe('Pikachu');
  expect(selectCharacter('unknown').name).toBe('Pikachu');
});

it('ships the portrait and all registered sprite sheets',()=>{
  for (const member of Object.values(characters)) {
    for(const pose of ['portrait',...Object.keys(member.clips)]){
      const file='public/actors/players/'+member.name.toLowerCase()+'/'+pose+'.png';
      expect(existsSync(file),file).toBe(true);
    }
    expect(new Set(member.clips.run.frames).size).toBeGreaterThan(1);
  }
});
