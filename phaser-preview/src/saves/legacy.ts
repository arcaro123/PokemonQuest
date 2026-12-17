export const legacyKeys = ['pokequest_save_visual', 'pokequest_records_visual', 'pokequest_medals_visual'] as const;
const classicKeys = ['pokequest_save', 'pokequest_records', 'pokequest_medals'] as const;

type LegacyStore = Pick<Storage, 'getItem'>;

function readEntry(storage: LegacyStore, key: string) {
  const raw = storage.getItem(key);
  try {
    const value: unknown = raw === null ? null : JSON.parse(raw);
    return {raw, value, valid: true};
  } catch {
    return {raw, value: null, valid: false};
  }
}

export function readLegacy(storage: LegacyStore, keys: readonly string[] = legacyKeys) {
  return Object.fromEntries(keys.map(key => [key, readEntry(storage, key)]));
}

// The two Python versions have independent economies. Prefer the visual version
// when present and never merge balances, upgrades or records from separate games.
export function legacyProfile(storage: LegacyStore) {
  for (const keys of [legacyKeys, classicKeys]) {
    const entries = readLegacy(storage, keys);
    const [save, records, medals] = keys.map(key => entries[key].value);
    if (![save, records, medals].some(value => value && typeof value === 'object' && !Array.isArray(value))) continue;
    const profile = save as {points?: unknown, upgrades?: unknown} | null;
    return {points: profile?.points, upgrades: profile?.upgrades, records, medals};
  }
  return null;
}
