import { test, expect } from '@playwright/test';
import { captureScene } from './scene-fixture';

const team = ['Pikachu', 'Jolteon', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon'];
for (const character of team) {
  test(character + ' keeps its proportions, footing and hitbox across poses', async ({ page }) => {
    await captureScene(page);
    await page.goto('/?character=' + character);
    await page.waitForFunction(() => (window as any).__pq?.snapshot().grounded);
    await expect(page.locator('#character')).toHaveValue(character);
    await expect(page.locator('#character option')).toHaveText(team);

    // Take all measurements on the frame that matched. A later evaluation can
    // race the next drawing in short run cycles.
    const checkPose = async (pose: string, previousFrame?: number) => {
      const match = await page.waitForFunction(
        ({ key, previousFrame }) => {
          const game = (window as any).__pq;
          const { player } = game.scene;
          const index = Number(player.frame.name);
          if (player.texture.key !== key || index === previousFrame) return null;
          return {
            ...game.snapshot(),
            index,
            frameWidth: player.frame.width,
            frameHeight: player.frame.height,
            // The common 112px cell includes margins above the head and below the feet.
            height: 84 * player.scaleY,
            feet: player.getBounds().top + 104 * player.scaleY,
            bodyBottom: player.body.bottom,
          };
        },
        { key: character + '-' + pose, previousFrame },
        { timeout: 3000 },
      );
      const frame = await match.jsonValue();
      expect(frame.character).toBe(character);
      expect(frame.frameWidth).toBe(112);
      expect(frame.frameHeight).toBe(112);
      const height = [32, 64, 72, 80, 80, 80][team.indexOf(character)];
      expect(frame.height).toBeCloseTo(height);
      expect(frame.displayHeight).toBeCloseTo((height * 112) / 84);
      expect(frame.displayWidth).toBeCloseTo(frame.displayHeight);
      expect(frame.bodyWidth).toBeCloseTo(30);
      expect(frame.bodyHeight).toBeCloseTo(30);
      expect(frame.feet).toBeCloseTo(frame.y + 15);
      expect(frame.feet).toBeCloseTo(frame.bodyBottom);
      return frame;
    };

    const idle = await checkPose('idle');
    await page.keyboard.down('ArrowRight');
    try {
      const stride = await checkPose('run');
      expect(Number.isInteger(stride.index)).toBe(true);
      const next = await checkPose('run', stride.index);
      expect(next.index).not.toBe(stride.index);
    } finally {
      await page.keyboard.up('ArrowRight');
    }
    expect((await checkPose('idle')).x).toBeGreaterThan(idle.x);
    await page.keyboard.down('ArrowDown');
    await checkPose('duck');
    await page.keyboard.up('ArrowDown');
    await checkPose('idle');
    {
      await page.keyboard.press('Space');
      const jump = await checkPose('jump');
      const airborne = await checkPose('jump', jump.index);
      expect(airborne.y).toBeLessThan(idle.y);
      await page.waitForFunction(() => (window as any).__pq.snapshot().grounded);
      await checkPose('idle');
    }
    await page.screenshot({ path: 'test-results/character-' + character + '.png' });
  });
}
