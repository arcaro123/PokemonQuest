import type { Save } from '../save/profile';

export function sanctuaryURL(current: string) {
  const url = new URL(current);
  url.search = '?menu=1';
  return url.href;
}

// A campaign link can locate a save, but cannot create or rewind a run.
// Standalone levels remain available to the browser tests and for practice.
export function gameURL(current: string, run: Save['run']): URL | null {
  const url = new URL(current);
  const params = url.searchParams;
  if (params.get('menu') === '1') return null;
  if (params.get('campaign') === '1') {
    if (!run) return null;
    params.set('level', String(run.level));
    params.set('variant', String(run.variant ?? 1));
    params.set('difficulty', run.difficulty);
    params.set('character', run.character);
    params.delete('specialLevel');
    return url;
  }
  return ['level', 'character', 'variant', 'difficulty', 'specialLevel'].some((k) => params.has(k))
    ? url
    : null;
}
