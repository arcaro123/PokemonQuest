import {test,expect} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
test('60 second Phaser benchmark',async({page})=>{
 test.setTimeout(100000);
 await page.goto('/');await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__pq?.ready)),{timeout:20000}).toBe(true);
 await page.evaluate(()=> (window as any).__pq.resetMetrics());
 const start=Date.now();
 for(let i=0;i<30;i++){
 const key=i%2?'ArrowLeft':'ArrowRight';await page.keyboard.down(key);
 await page.keyboard.press('Space');await page.waitForTimeout(800);
 await page.keyboard.press('x');await page.waitForTimeout(200);await page.keyboard.up(key);
 await page.waitForTimeout(Math.max(0,start+(i+1)*2000-Date.now()));
 }
 const report=await page.evaluate(()=> (window as any).__pq.report());
 mkdirSync('evidence',{recursive:true});writeFileSync('evidence/phaser-60s.json',JSON.stringify({environment:'CI software WebGL; not a hardware comparison',...report},null,2));
 expect(report.frames).toBeGreaterThan(0);
 await page.screenshot({path:'evidence/phaser-60s.png'});
});