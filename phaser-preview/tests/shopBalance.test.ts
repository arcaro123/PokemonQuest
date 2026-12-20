import {describe, expect, it} from 'vitest';
import type {CharacterName} from '../src/combat/attacks';
import {abilities} from '../src/player/abilities';
import {DODGE_UPGRADE_ID, emptySave, purchase, rank, specialId, upgrades} from '../src/save/profile';

const team = Object.keys(upgrades) as CharacterName[];

describe('shop balance', () => {
  it('lets early points buy a first rank but puts max attacks beyond one clean campaign’s base income', () => {
    // Eight balls per stage, at 1/2/3 points across levels 1–4/5–7/8–10.
    const baseCampaignIncome = 8 * (4 + 3 * 2 + 3 * 3);
    for (const name of team) {
      const prices = upgrades[name].map(item => item.costs[0]);
      expect(Math.min(...prices)).toBeLessThanOrEqual(8 * 4);
      const attack = upgrades[name].find(item => item.id === specialId[name])!;
      expect(attack.costs).toEqual([35, 81, 154]);
      expect(attack.costs.reduce((sum, price) => sum + price, 0)).toBeGreaterThan(baseCampaignIncome);
    }
  });

  it('unlocks dodge only for the character that buys it and charges once', () => {
    const save = emptySave();
    const dodgePrice = 42;
    for (const name of team) {
      expect(upgrades[name].find(item => item.id === DODGE_UPGRADE_ID)?.costs).toEqual([dodgePrice]);
      expect(abilities(save, name).dodge).toBe(false);
    }
    save.points = dodgePrice - 1;
    expect(purchase(save, 'Pikachu', DODGE_UPGRADE_ID)).toBe(false);
    save.points++;
    expect(purchase(save, 'Pikachu', DODGE_UPGRADE_ID)).toBe(true);
    expect(save.points).toBe(0);
    expect(abilities(save, 'Pikachu').dodge).toBe(true);
    expect(abilities(save, 'Jolteon').dodge).toBe(false);
    expect(rank(save, 'Pikachu', DODGE_UPGRADE_ID)).toBe(1);
    save.points = dodgePrice;
    expect(purchase(save, 'Pikachu', DODGE_UPGRADE_ID)).toBe(false);
    expect(save.points).toBe(dodgePrice);
  });
});
