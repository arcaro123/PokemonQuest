import {test,expect} from '@playwright/test';import {mkdirSync} from 'node:fs';
test('regional layouts load in actual browser',async({page})=>{
 test.setTimeout(90000);mkdirSync('evidence',{recursive:true});
 for(const level of [1,3,5,7,9,10]){
 const errors:string[]=[];const listener=(e:Error)=>errors.push(e.message);page.on('pageerror',listener);
 await page.goto('/?level='+level+'&variant=2');await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__pq?.ready)),{timeout:15000}).toBe(true);
 const state=await page.evaluate(()=> (window as any).__pq.snapshot());
 expect(state.level).toBe(level);expect(state.variant).toBe(2);expect(state.totalBalls).toBe(8);expect(state.platformCount).toBeGreaterThan(2);
 await page.screenshot({path:'evidence/regional-'+level+'.png'});expect(errors).toEqual([]);page.off('pageerror',listener);
 }
});