import { it, expect } from 'vitest';
import { gameURL, sanctuaryURL } from '../src/levels/routing';

const base = 'https://example.com/preview/';
const save = { level: 6, variant: 0, character: 'Jolteon', difficulty: 'normal', deaths: 4 } as const;
it('opens the sanctuary by default and after a finished campaign', () => {
  expect(gameURL(base, null)).toBeNull();
  expect(gameURL(base, save)).toBeNull();
  expect(gameURL(base + '?campaign=1&level=11', null)).toBeNull();
  expect(sanctuaryURL(base + '?level=6&campaign=1')).toBe(base + '?menu=1');
});
it('practice cannot move the checkpoint and campaign links cannot select a reward or difficulty', () => {
  const query = '?level=11&difficulty=dificil&variant=2&character=Flareon&specialLevel=3';
  expect(gameURL(base + query, save)?.href).toBe(base + query);
  const campaign = gameURL(base + query + '&campaign=1', save)!;
  expect(Object.fromEntries(campaign.searchParams)).toEqual({
    campaign: '1',
    level: '6',
    difficulty: 'normal',
    variant: '0',
    character: 'Jolteon',
  });
});
