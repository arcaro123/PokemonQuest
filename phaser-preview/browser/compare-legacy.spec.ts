import {test,expect} from '@playwright/test';
import {sampleFrames} from './frame-probe';
import {mkdirSync,writeFileSync} from 'node:fs';
test('paired browser frame pacing diagnostic',async({page})=>{
 const legacy=process.env.PQ_LEGACY_URL;
 test.skip(!legacy,'Requires a separately served Pygbag build; never uses production automatically');
 test.setTimeout(180000);
 const results=[];
 for(const [engine,url] of [['pygame',legacy!],['phaser','/']]){
 await page.goto(url);await expect(page.locator('canvas').first()).toBeVisible({timeout:30000});
 // Only a presentation pacing diagnostic, not equivalent gameplay.
 await page.waitForTimeout(3000);
 const metrics=await sampleFrames(page,60000);
 results.push({engine,...metrics});
 }
 mkdirSync('evidence',{recursive:true});writeFileSync('evidence/paired-frame-pacing.json',JSON.stringify({scope:'idle canvas requestAnimationFrame cadence only; not game simulation FPS or parity'},null,2).slice(0,-1)+',"results":'+JSON.stringify(results,null,2)+'}');
});
