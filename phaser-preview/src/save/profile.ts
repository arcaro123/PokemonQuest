import type {CharacterName} from '../combat/attacks';
import type {Difficulty} from '../enemies/roster';
import {bossHP} from '../bosses/model';
import {FINAL_LEVEL} from '../levels/progression';
import {characters} from '../player/characters';
import {legacyProfile} from '../saves/legacy';

export type Upgrade = {id: string; name: string; description: string; costs: number[]};

function item(id: string, name: string, description: string, baseCosts: number[]): Upgrade {
  // Keep the first rank attainable, while higher ranks consume a larger share of
  // the richer late-level economy. Prices are fixed so an unfinished run never
  // discounts a rank, and existing purchased ranks require no migration.
  const costs = baseCosts.map((base, rank) => Math.ceil(base * (3.5 + rank)));
  return {id, name, description, costs};
}

// Upgrade definitions may be shared. Purchased ranks are always stored per character.
export const DODGE_UPGRADE_ID = 'esquiva';
const dodge = item(DODGE_UPGRADE_ID, 'Esquiva', 'Prem Majúscules esquerra o dreta per esquivar un instant. Cal esperar abans de repetir-ho.', [12]);
const tripleJump = item('triple_salt', 'Triple salt', 'Un tercer salt a l’aire', [8]);
const bonusPoints = item('punts_extra', 'Punts extra', '+1 punt per Poké Ball per cada millora', [6, 12]);
const extraLife = item('vida_extra', 'Vida extra', 'Una vida més per nivell. Reviure compta com a mort.', [12, 20]);
const speed = item('velocitat', 'Més ràpid', 'Més velocitat de moviment', [5, 10, 15]);
const glide = item('planeig', 'Planeig', 'Caiguda més lenta', [6, 12]);
const agility = item('cos_agil', 'Cos àgil', 'Col·lisió més petita', [7, 14]);
const magnet = item('imant', 'Imant', 'Atrau les Poké Balls', [5, 10, 15]);
const highJump = item('salt_alt', 'Salt alt', 'Primer salt més potent', [5, 10, 15]);
const airJump = item('doble_fort', 'Doble salt potent', 'Segon salt més potent', [6, 12]);
const slow = item('enemics_lents', 'Enemics lents', 'Redueix la velocitat dels enemics', [5, 10]);

export const upgrades: Record<CharacterName, Upgrade[]> = {
  Pikachu: [
    tripleJump,
    bonusPoints,
    item('rebot', 'Rebot elèctric', 'Rebot més alt en trepitjar el cap final', [5, 10]),
    extraLife,
    item('cua', 'Llamp elèctric', 'Desbloqueja i millora els atacs', [10, 18, 28]),
    dodge
  ],
  Jolteon: [
    speed,
    glide,
    agility,
    magnet,
    item('plasma', 'Ona de plasma', 'Desbloqueja i millora els atacs', [10, 18, 28]),
    dodge
  ],
  Flareon: [
    highJump,
    airJump,
    item('mal_boss', 'Foc intens', 'Dany addicional al cap final', [12, 22]),
    slow,
    item('foc', 'Cometa de foc', 'Desbloqueja i millora els atacs', [10, 18, 28]),
    dodge
  ],
  Vaporeon: [
    glide,
    airJump,
    extraLife,
    magnet,
    item('aigua', 'Onada', 'Desbloqueja els atacs i millora l’onada que travessa els enemics', [10, 18, 28]),
    dodge
  ],
  Leafeon: [
    speed,
    tripleJump,
    agility,
    bonusPoints,
    item('fulles', 'Fulles tallants', 'Desbloqueja els atacs i millora el tall de fulles a curta distància', [10, 18, 28]),
    dodge
  ],
  Umbreon: [
    agility,
    highJump,
    slow,
    item('mal_boss', 'Nit profunda', 'Dany addicional al cap final', [12, 22]),
    item('ombra', 'Eclipsi', 'Desbloqueja els atacs i amplia la zona de l’explosió d’ombra', [10, 18, 28]),
    dodge
  ]
};
export const specialId: Record<CharacterName, string> = {
  Pikachu: 'cua', Jolteon: 'plasma', Flareon: 'foc',
  Vaporeon: 'aigua', Leafeon: 'fulles', Umbreon: 'ombra'
};

const difficulties = ['facil', 'normal', 'dificil'] as const;
type Medal = {completed: boolean; noDeaths: boolean};
type Run = {
  level: number;
  variant?: number;
  deaths: number;
  difficulty: Difficulty;
  character: CharacterName;
  fallen?: CharacterName[];
  bossHp?: number;
};

export interface Save {
  points: number;
  upgrades: Partial<Record<CharacterName, Record<string, number>>>;
  medals: Record<Difficulty, Medal>;
  records: Record<string, number>;
  run: Run | null;
  muted: boolean;
}

export const emptySave = (): Save => ({
  points: 0,
  upgrades: {},
  medals: {
    facil: {completed: false, noDeaths: false},
    normal: {completed: false, noDeaths: false},
    dificil: {completed: false, noDeaths: false}
  },
  records: {},
  run: null,
  muted: false
});

export const saveKey = 'pokemonquest-phaser-v1';

function validTime(value: unknown): value is number {
  return typeof value === 'number' && value >= 0.01 && Number.isSafeInteger(Math.round(value * 100));
}

function recordKey(level: number, difficulty: Difficulty) {
  // Match the Python keys, including unsuffixed records for hard mode.
  const stage = level === FINAL_LEVEL ? 'boss' : String(level);
  return difficulty === 'dificil' ? stage : stage + '_' + difficulty;
}

export function bestTime(save: Save, level: number, difficulty: Difficulty): number | undefined {
  return save.records[recordKey(level, difficulty)];
}

export function submitRecord(save: Save, level: number, difficulty: Difficulty, seconds: number) {
  const previous = bestTime(save, level, difficulty);
  const time = Math.round(seconds * 100) / 100;
  if (!Number.isInteger(level) || level < 1 || level > FINAL_LEVEL || !validTime(time) ||
      (previous !== undefined && time >= previous)) {
    return {best: previous ?? 0, isRecord: false};
  }
  save.records[recordKey(level, difficulty)] = time;
  return {best: time, isRecord: true};
}

function fields(data: unknown): Record<string, unknown> {
  return data !== null && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : {};
}

function counter(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function enabled(name: unknown): name is CharacterName {
  return typeof name === 'string' && Object.hasOwn(characters, name);
}

function validBossHp(run: Run, hp: unknown): hp is number {
  return run.level === FINAL_LEVEL && counter(hp) && hp > 0 && hp <= bossHP(run.difficulty);
}

function readRun(data: unknown): Run | null {
  const {level, variant, deaths, difficulty, character, fallen, bossHp} = fields(data);
  if (!counter(level) || level < 1 || level > FINAL_LEVEL || !counter(deaths) ||
      !difficulties.some(d => d === difficulty) || !enabled(character)) {
    return null;
  }
  const run: Run = {level, deaths, difficulty: difficulty as Difficulty, character};
  if (counter(variant) && variant <= 2) run.variant = variant;
  if (Array.isArray(fallen)) {
    const names = new Set(fallen.filter(enabled));
    names.delete(character);
    if (names.size) run.fallen = [...names];
  }
  if (validBossHp(run, bossHp)) run.bossHp = bossHp;
  return run;
}

// The scene counts deaths, including revivals. Only a final life consumes a teammate.
export function eliminate(save: Save, bossHp?: number): CharacterName[] {
  const run = save.run;
  if (!run) return [];
  const fallen = new Set(run.fallen);
  fallen.add(run.character);
  const remaining = Object.values(characters).map(c => c.name).filter(name => !fallen.has(name));
  if (!remaining.length) {
    save.run = null;
    return [];
  }
  run.fallen = [...fallen];
  run.character = remaining[0];
  if (validBossHp(run, bossHp)) run.bossHp = bossHp;
  else delete run.bossHp;
  return remaining;
}

export function readSave(): Save {
  const save = emptySave();
  try {
    const text = localStorage.getItem(saveKey);
    // Only bootstrap an absent Phaser profile. An existing zero balance is real.
    const raw = fields(text === null ? legacyProfile(localStorage) : JSON.parse(text));
    save.points = counter(raw.points) ? raw.points : 0;
    save.muted = raw.muted === true;
    save.run = readRun(raw.run);
    const savedUpgrades = fields(raw.upgrades);
    for (const character of Object.keys(upgrades) as CharacterName[]) {
      const owned = fields(savedUpgrades[character]);
      for (const upgrade of upgrades[character]) {
        const n = owned[upgrade.id];
        if (counter(n) && n <= upgrade.costs.length) (save.upgrades[character] ??= {})[upgrade.id] = n;
      }
    }
    const records = fields(raw.records);
    const medals = fields(raw.medals);
    for (const difficulty of difficulties) {
      const medal = fields(medals[difficulty]);
      const completed = medal.completed === true;
      save.medals[difficulty] = {completed, noDeaths: completed && (medal.noDeaths ?? medal.no_deaths) === true};
      for (let level = 1; level <= FINAL_LEVEL; level++) {
        const id = recordKey(level, difficulty);
        const value = records[id];
        if (validTime(value)) save.records[id] = value;
      }
    }
    return save;
  } catch {
    return emptySave();
  }
}

export function writeSave(save: Save): boolean {
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export const rank = (s: Save, c: CharacterName, id: string) => s.upgrades[c]?.[id] ?? 0;

export function purchase(save: Save, character: CharacterName, id: string): boolean {
  const upgrade = upgrades[character].find(u => u.id === id);
  const n = rank(save, character, id);
  if (!upgrade || !counter(n) || n >= upgrade.costs.length || !counter(save.points) || save.points < upgrade.costs[n]) return false;
  save.points -= upgrade.costs[n];
  (save.upgrades[character] ??= {})[id] = n + 1;
  return true;
}

// Keep unbanked pickups local to the attempt. A retry or reload must not
// let the same unfinished level pay out repeatedly.
export function pickupBaseValue(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level >= FINAL_LEVEL) return 0;
  return level < 5 ? 1 : level < 8 ? 2 : 3;
}

export class LevelRewards {
  combo = 0;
  private lastPickup?: number;
  private byCharacter = new Map<CharacterName, number>();
  private lastCharacter?: CharacterName;

  get points() { return [...this.byCharacter.values()].reduce((total, points) => total + points, 0); }

  collect(save: Save, level: number, character: CharacterName, nowMs: number): number {
    const base = pickupBaseValue(level);
    if (!base) return 0;
    const elapsed = this.lastPickup === undefined ? Infinity : nowMs - this.lastPickup;
    this.combo = this.lastCharacter === character && elapsed >= 0 && elapsed <= 1500 ? this.combo + 1 : 1;
    this.lastPickup = nowMs;
    this.lastCharacter = character;
    const gained = base + rank(save, character, 'punts_extra') + (this.combo >= 3 ? 1 : 0);
    this.byCharacter.set(character, (this.byCharacter.get(character) ?? 0) + gained);
    return gained;
  }

  forfeit(character: CharacterName): number {
    const lost = this.byCharacter.get(character) ?? 0;
    this.byCharacter.delete(character);
    if (this.lastCharacter === character) {
      this.combo = 0;
      this.lastPickup = undefined;
      this.lastCharacter = undefined;
    }
    return lost;
  }

  bank(save: Save): number {
    const gained = Math.min(this.points, Number.MAX_SAFE_INTEGER - save.points);
    save.points += gained;
    this.byCharacter.clear();
    this.combo = 0;
    this.lastPickup = undefined;
    this.lastCharacter = undefined;
    return gained;
  }
}

export function awardMedal(save: Save, difficulty: Difficulty): boolean {
  if (save.run?.level !== FINAL_LEVEL || save.run.difficulty !== difficulty) return false;
  save.medals[difficulty].completed = true;
  if (save.run.deaths === 0) save.medals[difficulty].noDeaths = true;
  save.run = null;
  return true;
}
