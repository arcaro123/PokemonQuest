import { expect, test, type Page } from '@playwright/test';
import { captureScene } from './scene-fixture';

async function fixture(page: Page, level: number) {
  await captureScene(page);
  await page.goto(`/?level=${level}&variant=0&character=Pikachu`);
  await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
  await page.evaluate(() => {
    const scene = (window as any).__pq.scene;
    for (const enemy of scene.enemies) enemy.sprite.disableBody(true, true);
    scene.sky.update = () => false; // Focus the check on platform physics.
  });
}
async function dropOnto(page: Page, kind: string) {
  return page.evaluate(kind => {
    const { player, dynamicPlatforms } = (window as any).__pq.scene;
    const shelf = dynamicPlatforms.ledges.find((l: any) => l.spec.kind === kind);
    player.body.reset(shelf.body.center.x, shelf.body.y - 35);
    return shelf.body.y;
  }, kind);
}
async function onShelf(page: Page, y: number) {
  await page.waitForFunction(y => {
    const scene = (window as any).__pq.scene;
    return scene.player.body.blocked.down && Math.abs(scene.player.body.bottom - y) < 2;
  }, y, { timeout: 5000 });
}
test('a moving shelf carries a standing player and permits a deliberate drop', async ({ page }) => {
  await fixture(page, 5);
  const y = await dropOnto(page, 'moving');
  await onShelf(page, y);
  const initial = await page.evaluate(() => (window as any).__pq.snapshot().x);
  await page.waitForFunction(initial => {
    const state = (window as any).__pq.snapshot();
    return state.grounded && Math.abs(state.x - initial) > 5;
  }, initial, { timeout: 3500 });
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(y => (window as any).__pq.scene.player.body.bottom > y + 20, y);
});
test('a marked shelf flashes, crumbles underfoot and can respawn', async ({ page }) => {
  await fixture(page, 7);
  const y = await dropOnto(page, 'crumbling');
  const phase = async () => page.evaluate(() => {
    const { ledges } = (window as any).__pq.scene.dynamicPlatforms;
    const { body, image, crumble } = ledges.find((l: any) => l.spec.kind === 'crumbling');
    return [crumble.phase, body.enable, image.visible];
  });
  await onShelf(page, y);
  await expect.poll(phase).toEqual(['warning', true, true]);
  await expect.poll(phase, { timeout: 2500 }).toEqual(['gone', false, false]);
  await expect.poll(phase, { timeout: 5500 }).toEqual(['intact', true, true]);
});
