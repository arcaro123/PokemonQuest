import {test,expect} from '@playwright/test';
test('ground enemy uses distinct original walk frames',async({page})=>{
 await page.goto('/?level=4&difficulty=normal');await page.waitForFunction(()=>Boolean((window as any).__pq?.ready));
 const snap=()=>page.evaluate(()=>(window as any).__pq.snapshot());
 const frames=new Set<string>();for(let i=0;i<8;i++){const wolf=(await snap()).enemies.find((e:any)=>e.kind==='ground_chaser');expect(wolf).toBeTruthy();expect(wolf.hp).toBe(4);frames.add(wolf.texture);await page.waitForTimeout(125);}
 expect([...frames].filter(k=>/^groundRun[1-4]$/.test(k)).length).toBeGreaterThanOrEqual(2);
 await page.screenshot({path:'test-results/enemies-level4.png'});
});
for(const level of [1,3,5,7,9,10])test('regional roster level '+level,async({page})=>{
 await page.goto('/?level='+level+'&difficulty=dificil');await page.waitForFunction(()=>Boolean((window as any).__pq?.ready));
 const a=await page.evaluate(()=>(window as any).__pq.snapshot());expect(a.enemies.length).toBeGreaterThan(0);expect(a.enemies.every((e:any)=>e.hp>0&&e.x>=0&&e.x<=1024)).toBe(true);
 await page.screenshot({path:'test-results/enemies-level'+level+'.png'});
});