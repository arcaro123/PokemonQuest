import { expect, test } from '@playwright/test';
import type { Save } from '../src/save/profile';
import { captureScene } from './scene-fixture';

test('all eleven campaign checkpoints, rewards and the final medal survive navigation', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await captureScene(page);
  const save = (): Promise<Save> =>
    page.evaluate(() => JSON.parse(localStorage.getItem('pokemonquest-phaser-v1')!));
  const ready = (level: number) =>
    page.waitForFunction(
      (expected) => {
        const game = (window as any).__pq;
        return game?.ready && game.snapshot().level === expected;
      },
      level,
      { timeout: 15_000 },
    );
  const completed = () =>
    page.waitForFunction(() => (window as any).__pq.snapshot().complete, undefined, { timeout: 12_000 });

  await page.goto('/?menu=1');
  await page.getByLabel('Dificultat').selectOption('facil');
  await page.getByRole('button', { name: 'Nova partida' }).click();
  let points = 0;
  for (let level = 1; level <= 10; level++) {
    await test.step('Level ' + level, async () => {
      await ready(level);
      const currentURL = page.url();
      expect(await save()).toMatchObject({
        points,
        run: { level, deaths: 0, difficulty: 'facil', character: 'Pikachu' },
      });
      // Isolate progression from enemy AI. Move to each collectible on a physics
      // tick, ending away from the door to check the unbanked score separately.
      await page.evaluate(() => {
        for (const enemy of (window as any).__pq.scene.enemies) enemy.sprite.disableBody(true, true);
      });
      await page.waitForFunction(
        () => {
          const { player, balls, exit } = (window as any).__pq.scene;
          const nearest = balls
            .getChildren()
            .filter((ball: any) => ball.active)
            .sort(
              (a: any, b: any) => Math.abs(a.x - exit.bounds.centerX) - Math.abs(b.x - exit.bounds.centerX),
            )[0];
          if (!nearest) return true;
          player.body.reset(nearest.x, nearest.y);
          return false;
        },
        undefined,
        { timeout: 5_000 },
      );
      const state = await page.evaluate(() => (window as any).__pq.snapshot());
      expect(state).toMatchObject({ collected: 8, complete: false, points });
      expect(state.pendingPoints).toBeGreaterThanOrEqual(level <= 5 ? 8 : 16);
      expect((await save()).points).toBe(points);
      await page.evaluate(() => {
        const { player, exit } = (window as any).__pq.scene;
        player.body.reset(exit.bounds.centerX, exit.bounds.centerY);
      });
      await completed();
      points += state.pendingPoints;
      expect(await save()).toMatchObject({ points, run: { level: level + 1, deaths: 0 } });

      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await ready(level + 1);
      if (level === 1) {
        // Reopening a stale link cannot rewind the run or pay the same reward twice.
        await page.goto(currentURL);
        await ready(2);
        expect(await save()).toMatchObject({ points, run: { level: 2 } });
      }
    });
  }

  const finalURL = page.url();
  // Apply damage through the actual phase and invulnerability checks, without
  // aiming projectiles or directly changing health, save data or completion flags.
  await page.waitForFunction(
    () => {
      const { boss, playTime } = (window as any).__pq.scene;
      boss.hit(1, playTime);
      return boss.health.hp === 0;
    },
    undefined,
    { timeout: 12_000 },
  );
  // A reload during the 4.6 s victory sequence must not lose the medal.
  await expect.poll(async () => (await save()).run, { timeout: 2000 }).toBeNull();
  expect((await save()).medals.facil.noDeaths).toBe(true);
  expect(await page.evaluate(() => (window as any).__pq.snapshot().complete)).toBe(false);
  await completed();
  const victory = await save();
  expect(victory).toMatchObject({
    points,
    run: null,
    medals: {
      facil: { completed: true, noDeaths: true },
      normal: { completed: false },
      dificil: { completed: false },
    },
  });
  await page.keyboard.press('Enter');
  const start = page.getByRole('button', { name: 'Nova partida' });
  await expect(start).toBeVisible();
  await page.getByRole('button', { name: /Medalles 2\/6/ }).click();
  const times = page.locator('#records tr td:first-of-type');
  await expect(times).toHaveCount(11);
  expect((await times.allTextContents()).every((time) => /^\d+:\d\d,\d\d$/.test(time))).toBe(true);
  await page.goto(finalURL);
  await expect(start).toBeVisible();
  expect(await save()).toEqual(victory);
  expect(errors).toEqual([]);
});
