import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';

for (const [character, basic, special] of [
  ['Pikachu', 'spark', 'bolt'],
  ['Jolteon', 'needle', 'ring'],
  ['Flareon', 'ember', 'fire'],
  ['Vaporeon', 'bubble', 'wave'],
  ['Leafeon', 'leaf', 'razor'],
  ['Umbreon', 'shade', 'eclipse'],
]) {
  test(character + ' fires distinct attacks', async ({ page }) => {
    await captureScene(page);
    await page.goto('/?character=' + character + '&specialLevel=2');
    await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
    for (const [key, kind, pose] of [
      ['x', basic, 'attack'],
      ['c', special, 'special'],
    ]) {
      await page.keyboard.press(key);
      await page.waitForFunction(
        ({ kind, animation }) => {
          const { scene, snapshot } = (window as any).__pq;
          const state = snapshot();
          const player = scene.player;
          return (
            state.lastAttackKind === kind &&
            state.activeAttackFrames.some((frame: string) => frame.startsWith(kind + '-')) &&
            player.texture.key === animation &&
            Number(player.frame.name) > 0
          );
        },
        { kind, animation: character + '-' + pose },
        { timeout: 3000 },
      );
    }
    const state = await page.evaluate(() => (window as any).__pq.snapshot());
    expect(state).toMatchObject({ character, lastAttackKind: special, attackCount: 2 });
    await page.waitForFunction(
      (name) => (window as any).__pq.scene.player.texture.key === name + '-idle',
      character,
      { timeout: 3000 },
    );
  });
}
