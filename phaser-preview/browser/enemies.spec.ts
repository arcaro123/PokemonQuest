import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';

test('ground enemy keeps its feet on the floor through distinct walk frames', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=4&difficulty=normal');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  const frames = new Set<string>();
  for (let i = 0; i < 8; i++) {
    const wolf = await page.evaluate(() => {
      const { sprite, hp } = (window as any).__pq.scene.enemies.find(
        (e: any) => e.spawn.kind === 'ground_chaser',
      );
      return { hp, texture: sprite.texture.key, feet: sprite.getBounds().bottom, bottom: sprite.body.bottom };
    });
    expect(wolf.hp).toBe(4);
    expect(wolf.feet).toBeCloseTo(670);
    expect(wolf.bottom).toBeCloseTo(670);
    frames.add(wolf.texture);
    await page.waitForTimeout(125);
  }
  expect([...frames].filter((k) => /^groundRun[1-4]$/.test(k)).length).toBeGreaterThanOrEqual(2);
  await page.screenshot({ path: 'test-results/enemies-level4.png' });
});

for (const level of [1, 3, 5, 7, 9, 10]) {
  test('regional roster level ' + level, async ({ page }) => {
    await captureScene(page);
    await page.goto('/?level=' + level + '&difficulty=dificil');
    await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
    const enemies = await page.evaluate(() =>
      (window as any).__pq.scene.enemies.map(({ sprite, spawn, health, hp }: any) => ({
        kind: spawn.kind,
        x: sprite.x,
        hp,
        height: sprite.displayHeight,
        bodyWidth: sprite.body.width,
        bodyHeight: sprite.body.height,
        width: spawn.width,
        heightBeforeScaling: spawn.height,
        bar: health.visible ? health.texture.key : null,
        gap: sprite.getBounds().top - health.getBounds().bottom,
      })),
    );
    expect(enemies.length).toBeGreaterThan(0);
    const heights: Record<string, number> = { patrol: 56, sine: 46, chaser: 50, ground_chaser: 88 };
    for (const enemy of enemies) {
      expect(enemy.hp).toBeGreaterThan(0);
      expect(enemy.x).toBeGreaterThanOrEqual(0);
      expect(enemy.x).toBeLessThanOrEqual(1024);
      expect(enemy.height).toBeCloseTo(heights[enemy.kind]);
      expect(enemy.bodyWidth).toBeCloseTo(enemy.width);
      expect(enemy.bodyHeight).toBeCloseTo(enemy.heightBeforeScaling);
      expect(enemy.bar).toBe('hp-' + enemy.hp + '-' + enemy.hp);
      expect(enemy.gap).toBeGreaterThanOrEqual(0);
    }
    await page.screenshot({ path: 'test-results/enemies-level' + level + '.png' });
  });
}

test('a returning flyer gets its full health bar back', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=1&difficulty=normal&specialLevel=3');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    const { player, enemies } = (window as any).__pq.scene;
    const flyer = enemies.find((e: any) => e.spawn.kind === 'sine');
    player.body.reset(flyer.sprite.x - 150, flyer.sprite.y);
    player.body.setAllowGravity(false);
  });
  await page.keyboard.press('c');
  await page.waitForFunction(() => {
    const flyer = (window as any).__pq.scene.enemies.find((e: any) => e.spawn.kind === 'sine');
    return !flyer.sprite.active && !flyer.health.visible && flyer.respawnAt > 0;
  });
  // Skip just the respawn delay. The flyer still has to re-enter under its own movement.
  await page.evaluate(() => {
    const scene = (window as any).__pq.scene;
    scene.enemies.find((e: any) => e.spawn.kind === 'sine').respawnAt = scene.playTime;
  });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const e = (window as any).__pq.scene.enemies.find((e: any) => e.spawn.kind === 'sine');
        return (
          e.sprite.active && !e.motion.entering && e.health.visible && e.hp === 2 && e.health.texture.key
        );
      }),
    )
    .toBe('hp-2-2');
});

test('summoned enemies show one health segment until hit and retain the original hit area', async ({
  page,
}) => {
  await captureScene(page);
  await page.goto('/?level=11&difficulty=dificil');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    (window as any).__pq.scene.boss.pending = { kind: 'summon', at: 0 };
  });
  await page.waitForFunction(() => (window as any).__pq.scene.boss.minions.length === 2);
  const check = await page.evaluate(() => {
    const boss = (window as any).__pq.scene.boss;
    const { sprite, health, bounds } = boss.minions[0];
    const state = {
      height: sprite.displayHeight,
      width: bounds.width,
      bar: health.texture.key,
      gap: sprite.getBounds().top - health.getBounds().bottom,
    };
    const hit = boss.hitMinion(bounds);
    return { ...state, hit, destroyed: !health.active, remaining: boss.minions.length };
  });
  expect(check).toMatchObject({
    height: 46,
    width: 36,
    bar: 'hp-1-1',
    hit: true,
    destroyed: true,
    remaining: 1,
  });
  expect(check.gap).toBeGreaterThan(0);
});

test('landing on a patrol removes a segment and bounces the player', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=1&difficulty=normal');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    const { player, enemies } = (window as any).__pq.scene;
    const patrol = enemies.find((e: any) => e.spawn.kind === 'patrol');
    player.body.reset(patrol.sprite.x, patrol.sprite.body.top - 36);
    player.setVelocityY(240);
  });
  await page.waitForFunction(
    () => {
      const { player, enemies } = (window as any).__pq.scene;
      const patrol = enemies.find((e: any) => e.spawn.kind === 'patrol');
      return patrol.hp === 2 && player.body.velocity.y < 0;
    },
    null,
    { timeout: 3000 },
  );
  expect(
    await page.evaluate(() => {
      const { enemies } = (window as any).__pq.scene;
      return enemies.find((e: any) => e.spawn.kind === 'patrol').health.texture.key;
    }),
  ).toBe('hp-3-2');
});
