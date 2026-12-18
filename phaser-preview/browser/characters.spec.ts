import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';

for (const character of ['Pikachu', 'Jolteon', 'Flareon']) {
  test(character + ' keeps its proportions, footing and hitbox across poses', async ({ page }) => {
    await captureScene(page);
    await page.goto('/?character=' + character);
    await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);

    const checkPose = async (pose: string, height = 60) => {
      await page.waitForFunction(
        (key) => (window as any).__pq.scene.player.texture.key === key,
        character + '-' + pose,
      );
      const frame = await page.evaluate(() => {
        const { player } = (window as any).__pq.scene;
        return {
          ...(window as any).__pq.snapshot(),
          aspect: player.frame.width / player.frame.height,
          feet: player.getBounds().bottom,
          bodyBottom: player.body.bottom,
        };
      });
      expect(frame.character).toBe(character);
      expect(frame.displayHeight).toBeCloseTo(height);
      expect(frame.displayWidth).toBeCloseTo(height * frame.aspect);
      expect(frame.bodyWidth).toBeCloseTo(30);
      expect(frame.bodyHeight).toBeCloseTo(30);
      expect(frame.feet).toBeCloseTo(frame.y + 15);
      expect(frame.feet).toBeCloseTo(frame.bodyBottom);
      return frame.x;
    };

    const x = await checkPose('idle');
    await page.keyboard.down('ArrowRight');
    await checkPose('run0');
    await checkPose('run1');
    await page.keyboard.up('ArrowRight');
    expect(await checkPose('idle')).toBeGreaterThan(x);
    await page.keyboard.down('ArrowDown');
    if (character === 'Pikachu') await checkPose('duck', 44);
    else await checkPose('idle');
    await page.keyboard.up('ArrowDown');
    await checkPose('idle');
    await page.screenshot({ path: 'test-results/character-' + character + '.png' });
  });
}
