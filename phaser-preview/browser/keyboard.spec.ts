import { expect, test, type Page } from '@playwright/test';
import { emptySave, saveKey, type Save } from '../src/save/profile';

// Seed only the initial profile. All interactions from here use the keyboard,
// menu buttons and the same read-only diagnostics exposed by the build.
async function play(page: Page, data: Save) {
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    },
    { key: saveKey, value: data },
  );
  await page.goto('/?campaign=1');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
}

const snapshot = (page: Page) => page.evaluate(() => (window as any).__pq.snapshot());

test('keyboard play collects eight balls, beats the patrol and opens the next level', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 1, variant: 1, character: 'Pikachu', difficulty: 'facil', deaths: 0 };
  data.upgrades.Pikachu = { cua: 3 };
  await play(page, data);
  const move = async (x: number) => {
    const right = (await snapshot(page)).x < x;
    const key = right ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        ({ target, forward }) => {
          const current = (window as any).__pq.snapshot().x;
          return forward ? current >= target : current <= target;
        },
        { target: x, forward: right },
        { timeout: 3000 },
      );
    } finally {
      await page.keyboard.up(key);
    }
  };
  const land = async (y: number) => {
    await page.waitForFunction(
      (target) => {
        const s = (window as any).__pq.snapshot();
        return s.grounded && Math.abs(s.y - target) < 2;
      },
      y,
      { timeout: 3000 },
    );
  };
  await move(45);
  await move(104);
  await page.keyboard.press('Space');
  await move(215);
  await land(525);
  await move(336);
  expect((await snapshot(page)).collected).toBe(3);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as any).__pq.snapshot().y < 450);
  await page.keyboard.press('c');
  await move(483);
  await land(435);
  expect((await snapshot(page)).enemies[0].active).toBe(false);
  await move(855);
  await land(525);
  await move(743);
  await move(815);
  await page.keyboard.down('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.up('ArrowDown');
  await land(655);
  expect((await snapshot(page)).collected).toBe(8);
  await move(929);
  await page.waitForFunction(() => (window as any).__pq.snapshot().complete, undefined, { timeout: 4000 });
  const result = await snapshot(page);
  expect(result.deaths).toBe(0);
  expect(result.points).toBeGreaterThanOrEqual(8);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().level === 2);
  expect((await snapshot(page)).points).toBe(result.points);
});

test('keyboard attacks win the easy final encounter through both phases', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 11, character: 'Flareon', difficulty: 'facil', deaths: 0 };
  data.upgrades.Flareon = { foc: 3, mal_boss: 2 };
  await play(page, data);
  await page.keyboard.press('x');
  await page.keyboard.press('c');
  await page.waitForFunction(() => (window as any).__pq.snapshot().boss.phase === 2, undefined, {
    timeout: 4000,
  });
  await page.waitForTimeout(1700);
  await page.keyboard.press('c');
  await page.keyboard.press('x');
  await page.waitForFunction(() => (window as any).__pq.snapshot().complete, undefined, { timeout: 10000 });
  expect((await snapshot(page)).boss.hp).toBe(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Medalles 2/6' })).toBeVisible();
});
