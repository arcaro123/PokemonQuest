import { describe, expect, it } from 'vitest';
import { ActionSkills, DODGE_COOLDOWN_MS, DODGE_MS, EVOLVE_MS, REVEAL_MS } from '../src/player/actionSkills';
import { emptySave, LevelRewards, pickupBaseValue } from '../src/save/profile';
import { crossesEnemyTop } from '../src/combat/stomp';

describe('PokémonQuest level skills', () => {
  it('reveals only once and for a fixed time', () => {
    const s = new ActionSkills();
    expect(s.reveal(100)).toBe(true);
    expect(s.reveal(101)).toBe(false);
    expect(s.revealRemaining(100 + REVEAL_MS - 1)).toBe(1);
    expect(s.revealRemaining(100 + REVEAL_MS)).toBe(0);
    expect(s.reveal(200 + REVEAL_MS)).toBe(false);
  });

  it('needs four pickups by a single character and absorbs only one hit', () => {
    const s = new ActionSkills();
    for (let i = 0; i < 3; i++) s.addCharge('Pikachu');
    s.addCharge('Jolteon');
    expect(s.evolve('Pikachu', 100)).toBe(false);
    s.addCharge('Pikachu');
    expect(s.evolve('Pikachu', 100)).toBe(true);
    expect(s.evolveRemaining('Pikachu', 100)).toBe(EVOLVE_MS);
    expect(s.absorb('Jolteon', 500)).toBe(false);
    expect(s.absorb('Pikachu', 500)).toBe(true);
    expect(s.absorb('Pikachu', 501)).toBe(false);
    expect(s.evolve('Pikachu', 600)).toBe(false);
  });

  it('resets charge on death and expires without absorbing a late hit', () => {
    const s = new ActionSkills();
    s.addCharge('Pikachu');
    s.loseLife('Pikachu');
    expect(s.chargeFor('Pikachu')).toBe(0);
    for (let i = 0; i < 4; i++) s.addCharge('Pikachu');
    s.evolve('Pikachu', 500);
    expect(s.absorb('Pikachu', 500 + EVOLVE_MS)).toBe(false);
  });

  it('requires dodge purchase, grants a brief window and retains cooldown after cancelling', () => {
    const s = new ActionSkills();
    expect(s.dodge(100, false, 1)).toBe(false);
    expect(s.dodge(100, true, -1)).toBe(true);
    expect(s.dodgeDirection).toBe(-1);
    expect(s.dodging(100 + DODGE_MS - 1)).toBe(true);
    expect(s.dodging(100 + DODGE_MS)).toBe(false);
    s.cancelDodge();
    expect(s.dodge(99 + DODGE_COOLDOWN_MS, true, 1)).toBe(false);
    expect(s.dodge(100 + DODGE_COOLDOWN_MS, true, 1)).toBe(true);
    expect(s.dodgeDirection).toBe(1);
  });

  it('sets late pickup values and erases just the dead character’s unbanked points', () => {
    expect(Array.from({ length: 11 }, (_, i) => pickupBaseValue(i + 1))).toEqual([1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0]);
    const save = emptySave();
    const rewards = new LevelRewards();
    for (let i = 0; i < 3; i++) rewards.collect(save, 8, 'Pikachu', i * 100);
    expect(rewards.collect(save, 8, 'Jolteon', 310)).toBe(3);
    expect(rewards.forfeit('Pikachu')).toBe(10);
    expect(rewards.forfeit('Pikachu')).toBe(0);
    expect(rewards.points).toBe(3);
    expect(rewards.bank(save)).toBe(3);
    expect(save.points).toBe(3);
    expect(rewards.bank(save)).toBe(0);
  });

  it('recognizes a straight top contact while rejecting side bumps and rising players', () => {
    const enemy = { x: 25, y: 70, width: 40 };
    const falling = { x: 41, y: 51, width: 20, height: 20, prev: { y: 43 }, velocity: { y: 260 } };
    expect(crossesEnemyTop(falling, enemy)).toBe(true);
    expect(crossesEnemyTop({ ...falling, x: 26 }, enemy)).toBe(true);
    expect(crossesEnemyTop({ ...falling, x: 63 }, enemy)).toBe(false);
    expect(crossesEnemyTop({ ...falling, prev: { y: 75 } }, enemy)).toBe(false);
    expect(crossesEnemyTop({ ...falling, velocity: { y: -50 } }, enemy)).toBe(false);
  });
});
