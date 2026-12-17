import {test,expect} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
test('real browser prototype movement and evidence',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?level=1');await expect(page.locator('canvas')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__pq?.ready))).toBe(true);
 const snapshot=()=>page.evaluate(()=> (window as any).__pq.snapshot());
 const initial=await snapshot();await page.keyboard.down('ArrowRight');await page.waitForTimeout(300);await page.keyboard.up('ArrowRight');const moved=await snapshot();expect(moved.x).toBeGreaterThan(initial.x+20);
 await expect.poll(async()=> (await snapshot()).grounded).toBe(true);await page.keyboard.down('Space');try{await expect.poll(async()=> (await snapshot()).y,{timeout:1500,intervals:[20,40,60]}).toBeLessThan(moved.y-10);}finally{await page.keyboard.up('Space');}
 await page.keyboard.down('x');await page.waitForTimeout(100);await page.keyboard.up('x');await page.waitForTimeout(400);
 mkdirSync('evidence',{recursive:true});await page.screenshot({path:'evidence/phaser-level1.png'});
 const report=await page.evaluate(()=> (window as any).__pq.report());expect(report.frames).toBeGreaterThan(0);expect(report.p95Ms).toBeGreaterThan(0);writeFileSync('evidence/phaser-smoke-metrics.json',JSON.stringify(report,null,2));await page.keyboard.press('F9');await expect(page.locator('#status')).toContainText('p95Ms');expect(errors).toEqual([]);
});
