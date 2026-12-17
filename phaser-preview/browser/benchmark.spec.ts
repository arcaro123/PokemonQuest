import {test, expect} from '@playwright/test';
import {mkdirSync, writeFileSync} from 'node:fs';
import {renderer, startPhaser} from './frame-probe';

test('60 second Phaser benchmark', async ({page, browser}) => {
  test.setTimeout(110000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await startPhaser(page);
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as any).__pq.resetMetrics());
  const start = Date.now();
  for (let i = 0; i < 30; i++) {
    const key = i % 2 ? 'ArrowLeft' : 'ArrowRight';
    await page.keyboard.down(key);
    await page.keyboard.press('Space', {delay: 80});
    await page.waitForTimeout(720);
    await page.keyboard.press('x', {delay: 80});
    await page.waitForTimeout(120);
    await page.keyboard.up(key);
    await page.waitForTimeout(Math.max(0, start + (i + 1) * 2000 - Date.now()));
  }
  const {report, state} = await page.evaluate(() => ({
    report: (window as any).__pq.report(), state: (window as any).__pq.snapshot()
  }));
  mkdirSync('evidence', {recursive: true});
  writeFileSync('evidence/phaser-60s.json', JSON.stringify({
    renderer, chromium: browser.version(), scope: 'Headless Chromium, level 1 movement, jumps and basic attacks',
    attackCount: state.attackCount, ...report
  }, null, 2));
  expect(errors).toEqual([]);
  expect(report.sampledMs).toBeGreaterThan(59000);
  expect(state.attackCount).toBeGreaterThan(0);
  expect(state.complete || state.gameOver || state.paused).toBeFalsy();
  await page.screenshot({path: 'evidence/phaser-60s.png'});
});
