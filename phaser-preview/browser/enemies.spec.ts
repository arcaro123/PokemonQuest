import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';
import { enemyArt } from '../src/enemies/art';
import { enemyScale, speciesFor, walks } from '../src/enemies/appearance';

test('Sableye keeps its feet on the floor through distinct walk frames', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=5&difficulty=normal');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  const frames = new Set<number>();
  for (let i = 0; i < 8; i++) {
    const walker = await page.evaluate(() => {
      const { sprite, hp } = (window as any).__pq.scene.enemies.find(
        (e: any) => e.spawn.kind === 'ground_chaser',
      );
      return {
        hp,
        texture: sprite.texture.key,
        frame: Number(sprite.frame.name),
        feet: sprite.getBounds().bottom - sprite.scaleY,
        bottom: sprite.body.bottom,
      };
    });
    expect(walker.hp).toBe(4);
    expect(walker.texture).toBe('Sableye');
    expect(walker.feet).toBeCloseTo(670);
    expect(walker.bottom).toBeCloseTo(670);
    frames.add(walker.frame);
    await page.waitForTimeout(125);
  }
  expect(frames.size).toBeGreaterThanOrEqual(2);
  expect([...frames].every((n) => Number.isInteger(n) && n >= 0 && n < 9)).toBe(true);
  await page.screenshot({ path: 'test-results/sableye-walk.png' });
});

for (const level of [1, 3, 4, 5, 7, 9, 10]) {
  test('regional roster level ' + level, async ({ page }) => {
    await captureScene(page);
    await page.goto('/?level=' + level + '&difficulty=dificil');
    await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
    const enemies = await page.evaluate(() =>
      (window as any).__pq.scene.enemies.map(({ sprite, spawn, health, hp }: any) => ({
        kind: spawn.kind,
        x: sprite.x,
        hp,
        texture: sprite.texture.key,
        frameWidth: sprite.frame.width,
        frameHeight: sprite.frame.height,
        scaleX: sprite.scaleX,
        scaleY: sprite.scaleY,
        bodyX: sprite.body.center.x - sprite.x,
        bodyY: sprite.body.center.y - sprite.y,
        feet: sprite.getBounds().bottom - sprite.scaleY,
        surface: spawn.y + spawn.height / 2 + (spawn.kind === 'ground_chaser' ? 0 : 6),
        bodyWidth: sprite.body.width,
        bodyHeight: sprite.body.height,
        width: spawn.width,
        heightBeforeScaling: spawn.height,
        bar: health.visible ? health.texture.key : null,
        gap: sprite.getBounds().top - health.getBounds().bottom,
      })),
    );
    expect(enemies.length).toBeGreaterThan(0);
    for (const [index, enemy] of enemies.entries()) {
      expect(enemy.hp).toBeGreaterThan(0);
      expect(enemy.x).toBeGreaterThanOrEqual(0);
      expect(enemy.x).toBeLessThanOrEqual(1024);
      const species = speciesFor(level, enemy.kind, index);
      const art = enemyArt[species];
      expect(enemy.texture).toBe(species);
      expect(enemy.frameWidth).toBe(art.frameWidth);
      expect(enemy.frameHeight).toBe(art.frameHeight);
      expect(enemy.scaleY).toBeCloseTo(enemyScale(species, enemy.kind));
      expect(enemy.scaleX).toBeCloseTo(enemy.scaleY);
      if (walks(species)) expect(enemy.feet).toBeCloseTo(enemy.surface);
      expect(enemy.bodyX).toBeCloseTo(0);
      expect(enemy.bodyY).toBeCloseTo(0);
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
    const scene = (window as any).__pq.scene;
    const boss = scene.boss;
    const { sprite, health, bounds } = boss.minions[0];
    const state = {
      summoned: boss.minions.map((m: any) => m.sprite.texture.key),
      scale: sprite.scaleY,
      width: bounds.width,
      height: bounds.height,
      bar: health.texture.key,
      gap: sprite.getBounds().top - health.getBounds().bottom,
    };
    const hit = boss.hitMinion(bounds);
    const defeat = scene.children.list.some((item: any) => item.texture?.key === 'DuskullDefeat');
    return {
      ...state,
      hit,
      defeat,
      destroyed: !health.active && !sprite.active,
      remaining: boss.minions.length,
    };
  });
  expect(check).toMatchObject({
    summoned: ['Duskull', 'Haunter'],
    scale: enemyScale('Duskull', 'sine'),
    height: 36,
    width: 36,
    defeat: true,
    bar: 'hp-1-1',
    hit: true,
    destroyed: true,
    remaining: 1,
  });
  expect(check.gap).toBeGreaterThan(0);
  await page.waitForFunction(
    () =>
      !(window as any).__pq.scene.children.list.some((item: any) => item.texture?.key === 'DuskullDefeat'),
    undefined,
    { timeout: 3000 },
  );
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
