import {expect, type Page} from '@playwright/test';
import {summarizeFrames} from '../src/core/metrics';

export const renderer = process.env.PQ_RENDERER === 'webgl' ? 'webgl' : 'canvas';

export async function startPhaser(page: Page) {
  await page.goto('/?level=1&renderer=' + renderer);
  await page.waitForFunction(() => (window as any).__pq?.ready, null, {timeout: 20000});
  const state = await page.evaluate(() => (window as any).__pq.snapshot());
  expect(state.level).toBe(1);
  expect(state.renderer).toBe(renderer);
}

export async function startLegacy(page: Page, url: string) {
  // The Pygbag loader has its own canvas. Wait for ticks from the Python loop.
  await page.addInitScript(() => {
    const probe = {state: '', recording: false, otherState: '', last: 0, times: [] as number[]};
    Object.assign(window, {
      pqLegacyProbe: probe,
      pqLegacyTick(state: string) {
        probe.state = state;
        if (!probe.recording) return;
        if (state !== 'playing') probe.otherState = state;
        const now = performance.now();
        if (probe.last) probe.times.push(now - probe.last);
        probe.last = now;
      }
    });
  });
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  // Pygbag waits for a media gesture before starting the game.
  await page.waitForFunction(() => (window as any).MM || (window as any).pqLegacyProbe.state, null, {timeout: 30000});
  await page.mouse.click(100, 100);
  for (const state of ['menu', 'difficulty', 'select', 'playing']) {
    await page.waitForFunction(s => (window as any).pqLegacyProbe.state === s, state, {timeout: state === 'menu' ? 60000 : 10000});
    if (state !== 'playing') await page.keyboard.press('Enter');
  }
}

export async function sampleFrames(page: Page, durationMs: number) {
  const raw = await page.evaluate(async duration => {
    const phaser = (window as any).__pq;
    const legacy = (window as any).pqLegacyProbe;
    const frames: number[] = [];
    let previous = 0;
    let hidden = document.hidden;
    const changed = () => { if (document.hidden) hidden = true; };
    document.addEventListener('visibilitychange', changed);
    const start = performance.now();
    if (phaser) phaser.resetMetrics();
    else legacy.recording = true;
    await new Promise<void>(resolve => {
      function tick(now: number) {
        if (previous) frames.push(now - previous);
        previous = now;
        if (now - start >= duration) resolve();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    document.removeEventListener('visibilitychange', changed);
    if (!phaser) legacy.recording = false;
    const state = phaser?.snapshot();
    return {
      frames, hidden, elapsedMs: performance.now() - start,
      heapBytes: (performance as any).memory?.usedJSHeapSize ?? null,
      game: phaser?.report(), ticks: phaser ? [] : legacy.times as number[],
      invalidState: phaser ? state.gameOver || state.complete || state.paused : legacy.otherState
    };
  }, durationMs);
  expect(raw.hidden).toBe(false);
  expect(raw.invalidState).toBeFalsy();
  const game = raw.game ?? summarizeFrames(raw.ticks);
  expect(game.sampledMs).toBeGreaterThan(durationMs * .95);
  return {elapsedMs: raw.elapsedMs, heapBytes: raw.heapBytes, game, animationFrame: summarizeFrames(raw.frames)};
}
