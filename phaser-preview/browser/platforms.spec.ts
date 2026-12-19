import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';

test('crouch drops one shelf per press and never bypasses the solid floor', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=1&variant=0&character=Jolteon');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    const { player, enemies } = (window as any).__pq.scene;
    for (const enemy of enemies) enemy.sprite.disableBody(true, true);
    player.body.reset(445, 406);
  });
  const land = async (y: number) =>
    page.waitForFunction(
      (y) => {
        const state = (window as any).__pq.snapshot();
        return state.grounded && Math.abs(state.y - y) < 1;
      },
      y,
      { timeout: 2500 },
    );
  await land(411);
  await page.keyboard.down('ArrowDown');
  await land(555);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__pq.snapshot().y)).toBeCloseTo(555);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(60);
  await page.keyboard.press('s');
  await land(655);
  await page.keyboard.down('s');
  await page.waitForTimeout(450);
  expect(await page.evaluate(() => (window as any).__pq.snapshot().y)).toBeCloseTo(655);
  await page.keyboard.up('s');
});
test('a raised island is solid when crouching', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=2&variant=1&character=Umbreon');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => (window as any).__pq.scene.player.body.reset(470, 600));
  await page.waitForFunction(() => Math.abs((window as any).__pq.snapshot().y - 605) < 1);
  await page.keyboard.down('s');
  await page.waitForTimeout(450);
  expect(await page.evaluate(() => (window as any).__pq.snapshot().y)).toBeCloseTo(605);
  await page.keyboard.up('s');
});
test('a step blocks walking through the cliff but can be climbed with a normal jump', async ({ page }) => {
  await captureScene(page);
  await page.goto('/?level=2&variant=1&character=Umbreon');
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    const { player, enemies } = (window as any).__pq.scene;
    for (const enemy of enemies) enemy.sprite.disableBody(true, true);
    player.body.reset(322, 655);
  });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(380);
  const state = () => page.evaluate(() => (window as any).__pq.snapshot());
  expect((await state()).x).toBeCloseTo(369);
  expect((await state()).y).toBeCloseTo(655);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as any).__pq.snapshot().x > 440);
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => (window as any).__pq.snapshot().grounded);
  expect((await state()).y).toBeCloseTo(605);
});
