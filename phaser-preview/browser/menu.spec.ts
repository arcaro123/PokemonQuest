import { expect, test, type Page } from '@playwright/test';
import { emptySave, saveKey, type Save } from '../src/save/profile';

async function openMenu(page: Page, profile: Save) {
  await page.addInitScript(
    ({ key, value }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
    },
    { key: saveKey, value: profile },
  );
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nova partida' })).toBeVisible();
}

const saved = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);

test('the default sanctuary has keyboard help and remembers mute across reloads', async ({ page }) => {
  const background = page.waitForResponse((response) => response.url().endsWith('/biomes/santuari.jpg'), {
    timeout: 8000,
  });
  await page.goto('/');
  const image = await background;
  expect(image.ok()).toBe(true);
  expect(image.headers()['content-type']).toContain('image/jpeg');
  await expect(page.locator('.sanctuary')).toHaveCSS('background-image', /santuari\.jpg/);
  await page.getByRole('button', { name: 'Silenciar so' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Activar so' })).toBeVisible();
  await page.getByRole('button', { name: 'Com es juga' }).click();
  const help = page.getByRole('dialog', { name: 'Com es juga' });
  await expect(help).toContainText('P o Esc');
  await expect(help).toContainText('doble salt');
  await expect(help).toContainText('de l’1 al 6');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
  await expect(page.getByRole('button', { name: 'Com es juga' })).toBeFocused();
  await page.getByRole('button', { name: 'Activar so' }).click();
  expect((await saved(page)).muted).toBe(false);
});

test('all six portraits and shops are available, and practice uses the same team', async ({ page }) => {
  const team = ['Pikachu', 'Jolteon', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon'];
  const profile = { ...emptySave(), muted: true };
  await openMenu(page, profile);
  const picks = page.getByRole('group', { name: 'Tria el personatge' });
  await expect(picks.getByRole('button')).toHaveText(team);
  for (const name of team) {
    const pick = picks.getByRole('button', { name });
    await expect
      .poll(() => pick.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await pick.click();
    await expect(page.getByRole('heading', { name: 'Botiga · ' + name })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(6);
  }
  await picks.getByRole('button', { name: 'Umbreon' }).press('ArrowUp');
  await expect(picks.getByRole('button', { name: 'Flareon', pressed: true })).toBeFocused();
  await page.goto('/?level=5&character=leafeon');
  const picker = page.getByLabel('Personatge');
  await expect(picker.locator('option')).toHaveText(team);
  await expect(picker).toHaveValue('Leafeon');
  await picker.selectOption('Vaporeon');
  await page.waitForURL((url) => url.searchParams.get('character') === 'Vaporeon');
  await expect(picker).toHaveValue('Vaporeon');
  expect(new URL(page.url()).searchParams.get('level')).toBe('5');
  expect(await saved(page)).toEqual(profile);
});

test('a failed shop write leaves the balance and rank intact and permits a retry', async ({ page }) => {
  const profile = { ...emptySave(), points: 28, muted: true };
  await openMenu(page, profile);
  await expect(page.getByRole('button', { name: /Vida extra/ })).toBeDisabled();
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) {
        Storage.prototype.setItem = original;
        throw new DOMException('Storage full', 'QuotaExceededError');
      }
      original.call(this, name, value);
    };
  }, saveKey);
  const triple = page.getByRole('article').filter({ hasText: 'Triple salt' });
  await triple.getByRole('button').click();
  await expect(page.getByRole('alert')).toContainText('No s’ha pogut desar');
  await expect(page.getByText('Punts disponibles: 28')).toBeVisible();
  await expect(triple).toContainText('0/1');
  expect(await saved(page)).toEqual(profile);
  await triple.getByRole('button').click();
  await expect(page.getByRole('alert', { includeHidden: true })).toBeEmpty();
  await expect(triple.getByRole('button')).toBeDisabled();
  expect(await saved(page)).toMatchObject({ points: 0, upgrades: { Pikachu: { triple_salt: 1 } } });
});

test('dodge is a one-time upgrade for the selected character', async ({ page }) => {
  await openMenu(page, { ...emptySave(), points: 84, muted: true });
  const dodge = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Esquiva' }) });
  const buy = dodge.getByRole('button', { name: /42 punts/ });
  await buy.click();
  await expect(dodge).toContainText('1/1');
  await expect(dodge.getByRole('button', { name: /Màxim/ })).toBeDisabled();
  await expect(page.getByText('Punts disponibles: 42')).toBeVisible();
  await page.getByRole('button', { name: 'Jolteon', exact: true }).click();
  await expect(dodge).toContainText('0/1');
  await expect(buy).toBeEnabled();
  await page.reload();
  await expect(dodge).toContainText('1/1');
  expect(await saved(page)).toMatchObject({ points: 42, upgrades: { Pikachu: { esquiva: 1 } } });
});

test('changing the selection only replaces a checkpoint after confirmation', async ({ page }) => {
  const profile = emptySave();
  profile.run = { level: 4, variant: 2, character: 'Pikachu', difficulty: 'facil', deaths: 2 };
  profile.points = 33;
  profile.muted = true;
  profile.medals.normal.completed = true;
  profile.records.boss_normal = 61.09;
  await openMenu(page, profile);
  await page.getByRole('button', { name: 'Medalles 1/6' }).click();
  const medals = page.getByRole('dialog', { name: 'Medalles' });
  const normal = medals.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Normal' }) });
  await expect(normal.getByRole('cell')).toHaveText(['Guanyada', 'Pendent']);
  await expect(medals.getByRole('row', { name: /Final/ }).getByRole('cell')).toHaveText([
    '—',
    '1:01,09',
    '—',
  ]);
  await medals.getByRole('button', { name: 'Tancar' }).click();

  await page.getByRole('button', { name: 'Pikachu' }).press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Jolteon', pressed: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Botiga · Jolteon' })).toBeVisible();
  await page.getByLabel('Dificultat').selectOption('dificil');
  const start = page.getByRole('button', { name: 'Nova partida' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await start.click();
  await expect(page.getByRole('button', { name: 'Continuar · nivell 4' })).toBeVisible();
  expect(await saved(page)).toEqual(profile);
  page.once('dialog', (dialog) => dialog.accept());
  await start.click();
  await page.waitForURL((url) => url.searchParams.get('campaign') === '1');
  expect(await saved(page)).toEqual({
    ...profile,
    run: { level: 1, variant: 1, character: 'Jolteon', difficulty: 'dificil', deaths: 0 },
  });
});

test.describe('touch device without a fine pointer', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });
  test('the shop is available while keyboard-only gameplay stays disabled', async ({ page }) => {
    const profile = emptySave();
    profile.run = { level: 3, character: 'Pikachu', difficulty: 'normal', deaths: 1 };
    profile.muted = true;
    await openMenu(page, profile);
    await expect(page.getByText(/ordinador amb teclat/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nova partida' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Continuar · nivell 3' })).toBeDisabled();
    await page.getByRole('button', { name: 'Umbreon' }).tap();
    await expect(page.getByRole('heading', { name: 'Botiga · Umbreon' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto('/?campaign=1');
    await expect(page.getByRole('link', { name: 'Torna al santuari' })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await saved(page)).toEqual(profile);
  });
});
