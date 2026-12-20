import { test, expect, type Page } from '@playwright/test';
import { captureScene } from './scene-fixture';
import { emptySave, saveKey, type Save } from '../src/save/profile';

async function start(page: Page, save: Save) {
  await captureScene(page);
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
    },
    { key: saveKey, data: save },
  );
  await page.goto('/?campaign=1&level=11&difficulty=dificil&specialLevel=3');
  await page.waitForFunction(() => (window as any).__pq?.ready);
}

const snapshot = (page: Page) => page.evaluate(() => (window as any).__pq.snapshot());
const saved = (page: Page): Promise<Save> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), saveKey);

test('pause freezes play time, cooldowns and position, mute survives a death and retry', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 5, variant: 0, character: 'Pikachu', difficulty: 'normal', deaths: 0 };
  data.points = 34;
  data.upgrades.Pikachu = { vida_extra: 1, triple_salt: 1 };
  await start(page, data);
  await page.keyboard.press('p');
  const paused = await snapshot(page);
  expect(paused).toMatchObject({ paused: true, level: 5, variant: 0, specialLevel: 0, lives: 1, deaths: 0 });
  await page.keyboard.press('n');
  await page.waitForTimeout(300);
  expect(await snapshot(page)).toMatchObject({ elapsedMs: paused.elapsedMs, y: paused.y, muted: true });
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await snapshot(page)).grounded).toBe(true);
  await page.keyboard.press('x');
  await page.keyboard.press('c');
  for (const jumps of [1, 2, 3]) {
    await page.keyboard.press('Space');
    await expect.poll(async () => (await snapshot(page)).jumps, { intervals: [16, 24, 40] }).toBe(jumps);
  }
  expect((await snapshot(page)).attackCount).toBe(0);
  // Fall into a real gap. An immediate second fall is shielded.
  const gap = () =>
    page.evaluate(() => {
      (window as any).__pq.scene.player.body.reset(500, 702);
    });
  await gap();
  await expect.poll(async () => (await snapshot(page)).deaths).toBe(1);
  await gap();
  await page.waitForTimeout(150);
  expect(await snapshot(page)).toMatchObject({ lives: 0, deaths: 1, gameOver: false });
  await page.waitForFunction(() => {
    const game = (window as any).__pq.scene;
    return game.playTime >= game.respawnShield;
  });
  await gap();
  await page.waitForFunction(() => (window as any).__pq.snapshot().gameOver);
  expect(await saved(page)).toMatchObject({ muted: true, points: 34, run: { level: 5, deaths: 2 } });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().character === 'Jolteon');
  expect(await snapshot(page)).toMatchObject({
    level: 5,
    deaths: 2,
    character: 'Jolteon',
    variant: 0,
    lives: 0,
    gameOver: false,
    muted: true,
    pendingPoints: 0,
  });
  expect((await saved(page)).run?.fallen).toEqual(['Pikachu']);
  await page.getByRole('button', { name: 'Santuari' }).click();
  await expect(page.getByRole('button', { name: 'Continuar · nivell 5' })).toBeVisible();
  expect((await saved(page)).medals.normal).toEqual({ completed: false, noDeaths: false });
});

test('purchased speed, smaller body and magnet work in a campaign', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 1, character: 'Jolteon', difficulty: 'facil', deaths: 0 };
  data.upgrades.Jolteon = { velocitat: 3, cos_agil: 2, imant: 3, planeig: 2 };
  await start(page, data);
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).vx).toBe(540);
  await page.keyboard.up('d');
  expect((await snapshot(page)).bodyWidth).toBeCloseTo(22);
  await page.evaluate(() => {
    const { balls, player } = (window as any).__pq.scene;
    const ball = balls.getChildren().find((b: any) => b.active);
    player.body.reset(ball.x + 52, ball.y);
  });
  await expect.poll(async () => (await snapshot(page)).pendingPoints).toBeGreaterThan(0);
  expect((await saved(page)).points).toBe(0);
});

test('a purchased basic attack deals upgraded damage without changing checkpoint or deaths', async ({
  page,
}) => {
  const data = emptySave();
  data.run = { level: 11, character: 'Flareon', difficulty: 'normal', deaths: 1 };
  data.upgrades.Flareon = { foc: 2, mal_boss: 2 };
  await start(page, data);
  await page.evaluate(() => (window as any).__pq.scene.player.body.reset(385, 650));
  await page.keyboard.press('x', { delay: 80 });
  await expect.poll(async () => (await snapshot(page)).boss.hp).toBe(19);
  await page.keyboard.press('c', { delay: 80 });
  await expect.poll(async () => (await snapshot(page)).boss.hp).toBe(15);
  expect((await saved(page)).run).toMatchObject({ level: 11, deaths: 1 });
});

test('quick taps damage a patrol and a reused projectile takes the new attack size', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 1, character: 'Pikachu', difficulty: 'normal', deaths: 0 };
  data.upgrades.Pikachu = { cua: 3 };
  await start(page, data);
  await page.evaluate(() => {
    const { player, enemies } = (window as any).__pq.scene;
    const patrol = enemies.find((e: any) => e.spawn.kind === 'patrol');
    // Keep the aim level while the patrol moves and genuine key events fire both attacks.
    player.body.reset(375, patrol.sprite.y);
    player.body.setAllowGravity(false);
  });
  const patrolState = () =>
    page.evaluate(() => {
      const patrol = (window as any).__pq.scene.enemies.find((e: any) => e.spawn.kind === 'patrol');
      return { hp: patrol.hp, bar: patrol.health.visible ? patrol.health.texture.key : null };
    });
  await expect.poll(patrolState).toEqual({ hp: 3, bar: 'hp-3-3' });
  await page.keyboard.press('x');
  await expect.poll(patrolState).toEqual({ hp: 2, bar: 'hp-3-2' });
  await page.keyboard.press('c');
  await expect.poll(patrolState).toEqual({ hp: expect.any(Number), bar: null });
  expect((await patrolState()).hp).toBeLessThanOrEqual(0);
  expect(
    await page.evaluate(() => {
      const shots = (window as any).__pq.scene.shots.getChildren();
      return shots.map((s: any) => Math.round(s.body.width));
    }),
  ).toEqual([340]);
});

test('a victory after dying earns a regular medal even when leaving during the final animation', async ({
  page,
}) => {
  const data = emptySave();
  data.run = { level: 11, character: 'Flareon', difficulty: 'normal', deaths: 1 };
  await start(page, data);
  await page.evaluate(() => {
    const scene = (window as any).__pq.scene;
    scene.boss.hit(22, scene.playTime);
  });
  await expect.poll(async () => (await saved(page)).run, { timeout: 2000 }).toBeNull();
  expect((await snapshot(page)).complete).toBe(false);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Medalles 1/6' })).toBeVisible();
  expect((await saved(page)).medals.normal).toEqual({ completed: true, noDeaths: false });
});

test('campaign switches preserve collected Poké Balls and spent lives, and restore the active member', async ({
  page,
}) => {
  const data = emptySave();
  data.run = { level: 5, variant: 0, character: 'Pikachu', difficulty: 'normal', deaths: 0 };
  data.upgrades.Pikachu = { vida_extra: 2, cua: 1 };
  data.upgrades.Jolteon = { cos_agil: 2, plasma: 2 };
  data.upgrades.Flareon = { foc: 3 };
  data.upgrades.Vaporeon = { aigua: 2 };
  data.upgrades.Leafeon = { fulles: 3 };
  data.upgrades.Umbreon = { ombra: 1 };
  await start(page, data);
  await page.evaluate(() => {
    const { player, enemies, balls } = (window as any).__pq.scene;
    for (const enemy of enemies) enemy.sprite.disableBody(true, true);
    const ball = balls.getChildren()[0];
    player.body.reset(ball.x, ball.y);
  });
  await expect.poll(async () => (await snapshot(page)).collected).toBe(1);
  expect((await snapshot(page)).pendingPoints).toBe(2);
  await page.evaluate(() => {
    (window as any).__pq.scene.player.body.reset(500, 702);
  });
  await expect.poll(async () => (await snapshot(page)).lives).toBe(1);
  await page.keyboard.press('2');
  await page.keyboard.press('3');
  expect(await snapshot(page)).toMatchObject({
    character: 'Jolteon',
    specialLevel: 2,
    lives: 0,
    collected: 1,
    bodyWidth: expect.closeTo(22, 10),
    bodyHeight: expect.closeTo(22, 10),
  });
  const center = await page.evaluate(() => {
    const { body } = (window as any).__pq.scene.player;
    return [body.halfWidth, body.halfHeight];
  });
  expect(center).toEqual([11, 11]);
  const ready = () =>
    page.waitForFunction(() => {
      const scene = (window as any).__pq.scene;
      return scene.playTime >= scene.switchReady;
    });
  await ready();
  await page.keyboard.press('Tab');
  expect(await snapshot(page)).toMatchObject({ character: 'Flareon', specialLevel: 3, pendingPoints: 0 });
  for (const [key, character, specialLevel] of [
    ['4', 'Vaporeon', 2],
    ['5', 'Leafeon', 3],
    ['6', 'Umbreon', 1],
  ] as const) {
    await ready();
    await page.keyboard.press(key);
    expect(await snapshot(page)).toMatchObject({ character, specialLevel, pendingPoints: 0, deaths: 1 });
    expect((await saved(page)).run?.character).toBe(character);
  }
  await ready();
  await page.keyboard.press('1');
  expect(await snapshot(page)).toMatchObject({ character: 'Pikachu', specialLevel: 1, lives: 1, deaths: 1 });
  await ready();
  await page.keyboard.press('2');
  await page.reload();
  await page.waitForFunction(() => (window as any).__pq?.ready);
  expect(await snapshot(page)).toMatchObject({ level: 5, character: 'Jolteon', specialLevel: 2, deaths: 1 });
});

test('all six teammates inherit the final encounter until the last member falls', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 11, character: 'Pikachu', difficulty: 'normal', deaths: 0 };
  data.points = 45;
  data.upgrades.Jolteon = { plasma: 1 };
  data.medals.facil.completed = true;
  await start(page, data);

  const lose = async () => {
    await page.evaluate(() => {
      const { player, boss } = (window as any).__pq.scene;
      player.body.reset(boss.sprite.x, 655);
    });
    await page.waitForFunction(() => (window as any).__pq.snapshot().gameOver);
  };
  const retry = async (key: string, character: string) => {
    await page.keyboard.press(key);
    await page.waitForFunction((name) => {
      const state = (window as any).__pq?.snapshot();
      return state?.character === name && state.grounded && !state.gameOver;
    }, character);
    expect((await snapshot(page)).boss).toMatchObject({ hp: 10, phase: 2, arenaStage: 'damaged' });
    await page.keyboard.press('1');
    expect((await snapshot(page)).character).toBe(character);
  };
  await page.evaluate(() => {
    const { boss, playTime } = (window as any).__pq.scene;
    boss.hit(12, playTime);
  });
  await page.waitForFunction(() => {
    const game = (window as any).__pq.scene;
    return game.playTime >= game.boss.health.roarUntil;
  });
  const fallen: string[] = [];
  for (const [key, name] of [
    ['b', 'Flareon'],
    ['Enter', 'Jolteon'],
    ['6', 'Umbreon'],
    ['4', 'Vaporeon'],
    ['5', 'Leafeon'],
  ]) {
    fallen.push((await snapshot(page)).character);
    await lose();
    expect((await saved(page)).run).toMatchObject({ fallen, bossHp: 10, deaths: fallen.length });
    await retry(key, name);
    expect((await saved(page)).run).toMatchObject({ character: name, fallen });
  }
  // Neither cycling nor pressing the fixed slot of any fallen teammate can revive it.
  for (const key of ['1', '2', '3', '4', '6', 'Tab']) {
    await page.keyboard.press(key);
    expect((await snapshot(page)).character).toBe('Leafeon');
  }
  await lose();
  expect(await saved(page)).toEqual({ ...data, run: null });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Nova partida' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continuar · nivell/ })).toHaveCount(0);
});

test('reviving after a projectile hit clears other incoming shots', async ({ page }) => {
  const data = emptySave();
  data.run = { level: 11, character: 'Pikachu', difficulty: 'normal', deaths: 0 };
  data.upgrades.Pikachu = { vida_extra: 1 };
  await start(page, data);
  await page.waitForFunction(() => (window as any).__pq.snapshot().grounded);
  await page.evaluate(() => {
    const { boss, player, playTime } = (window as any).__pq.scene;
    const projectile = {
      x: player.x,
      y: player.y,
      size: 12,
      vx: 0,
      vy: 0,
      until: playTime + 3000,
      warnUntil: 0,
      homingUntil: 0,
    };
    boss.shots.push({ ...projectile, x: player.x + 120 }, projectile);
  });
  await expect.poll(async () => (await snapshot(page)).deaths).toBe(1);
  expect(await snapshot(page)).toMatchObject({
    lives: 0,
    gameOver: false,
    boss: { projectiles: 0, hp: 22 },
  });
  expect((await saved(page)).run).toMatchObject({ character: 'Pikachu', deaths: 1 });
});
