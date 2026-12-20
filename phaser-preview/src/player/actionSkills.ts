import type { CharacterName } from '../combat/attacks';

export const REVEAL_MS = 2600;
export const EVOLVE_CHARGE = 4;
export const EVOLVE_MS = 12000;
export const DODGE_MS = 180;
export const DODGE_COOLDOWN_MS = 2500;
export const EVOLVE_SPEED = 1.25;

export class ActionSkills {
  private revealUsed = false;
  private revealUntil = 0;
  private charge = new Map<CharacterName, number>();
  private evolved?: CharacterName;
  private evolveUsed = false;
  private evolveUntil = 0;
  private dodgeUntil = 0;
  private dodgeReadyAt = 0;
  dodgeDirection = 1;

  reveal(now: number): boolean {
    if (this.revealUsed) return false;
    this.revealUsed = true;
    this.revealUntil = now + REVEAL_MS;
    return true;
  }
  revealRemaining(now: number) { return Math.max(0, this.revealUntil - now); }
  get canReveal() { return !this.revealUsed; }
  addCharge(character: CharacterName) {
    if (!this.evolveUsed) this.charge.set(character, Math.min(EVOLVE_CHARGE, this.chargeFor(character) + 1));
  }
  chargeFor(character: CharacterName) { return this.charge.get(character) ?? 0; }
  get canEvolve() { return !this.evolveUsed; }
  evolve(character: CharacterName, now: number): boolean {
    if (this.evolveUsed || this.chargeFor(character) < EVOLVE_CHARGE) return false;
    this.evolveUsed = true;
    this.evolved = character;
    this.evolveUntil = now + EVOLVE_MS;
    return true;
  }
  evolveRemaining(character: CharacterName, now: number) {
    return this.evolved === character ? Math.max(0, this.evolveUntil - now) : 0;
  }
  cancelEvolution() { this.evolved = undefined; }
  absorb(character: CharacterName, now: number): boolean {
    if (!this.evolveRemaining(character, now)) return false;
    this.cancelEvolution();
    return true;
  }
  loseLife(character: CharacterName) {
    this.charge.delete(character);
    this.cancelEvolution();
    this.cancelDodge();
  }
  dodge(now: number, unlocked: boolean, direction: number): boolean {
    if (!unlocked || this.dodgeCooldown(now)) return false;
    this.dodgeDirection = direction < 0 ? -1 : 1;
    this.dodgeUntil = now + DODGE_MS;
    this.dodgeReadyAt = now + DODGE_COOLDOWN_MS;
    return true;
  }
  dodging(now: number) { return now < this.dodgeUntil; }
  dodgeCooldown(now: number) { return Math.max(0, this.dodgeReadyAt - now); }
  cancelDodge() { this.dodgeUntil = 0; }
}
