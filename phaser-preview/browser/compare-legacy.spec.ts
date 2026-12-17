import {test, expect, type Page} from '@playwright/test';
import {renderer, sampleFrames, startLegacy, startPhaser} from './frame-probe';
import {mkdirSync, writeFileSync} from 'node:fs';

// Stay near the entrance in both games. Pygame moves per tick and Phaser per
// second, so time-based right/left inputs would otherwise drift into enemies.
async function replay(page:Page){
  const start=performance.now();
  const at=(ms:number)=>page.waitForTimeout(Math.max(0,start+ms-performance.now()));
  for(let n=0;n<30;n++){
    const t=n*2000;
    await at(t);
    await page.keyboard.down('ArrowLeft');
    await at(t+650);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('Space');
    await at(t+900);
    await page.keyboard.up('ArrowRight');
    await at(t+1030);
    await page.keyboard.up('Space');
    await at(t+1600);
    await page.keyboard.down('ArrowDown');
    await at(t+1800);
    await page.keyboard.up('ArrowDown');
  }
}

test('replays the same level 1 inputs on both engines', async ({page, browser}) => {
  const legacy = process.env.PQ_LEGACY_URL;
  test.skip(!legacy, 'Requires the isolated instrumented Pygbag build');
  const repeats = process.env.PQ_REPEATS === '3' ? 3 : 1;
  test.setTimeout(300000*repeats);
  const results = [];
  mkdirSync('evidence', {recursive:true});
  for(let run=1;run<=repeats;run++){
    for (const engine of ['pygame', 'phaser']) {
      const tab = await page.context().newPage();
      const errors:string[]=[];
      tab.on('pageerror',error=>errors.push(error.message));
      try {
        const loadStart=performance.now();
        if (engine === 'pygame') await startLegacy(tab, legacy!);
        else await startPhaser(tab);
        const readyMs=performance.now()-loadStart;
        const canvas = tab.locator('canvas').first();
        await expect(canvas).toBeVisible();
        const resolution = await canvas.evaluate(c => [c.width, c.height]);
        expect(resolution).toEqual([1024, 720]);
        await tab.waitForTimeout(3000);
        const [metrics] = await Promise.all([sampleFrames(tab,60000),replay(tab)]);
        expect(errors).toEqual([]);
        results.push({engine,run,readyMs,renderer: engine === 'phaser' ? renderer : 'Pygbag', resolution, ...metrics});
        console.log(engine,run,metrics.game.fps.toFixed(2),'FPS');
        writeFileSync('evidence/paired-replay.json', JSON.stringify({
          scope: 'Level 1 normal, 30 cycles of left, right, jump and crouch. A fresh page per run in the same browser context. Pygbag ready time includes menu navigation.',
          chromium: browser.version(), results
        }, null, 2));
      } finally {
        await tab.close();
      }
    }
  }
});
