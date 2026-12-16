import type {Page} from '@playwright/test';
export async function sampleFrames(page:Page, durationMs=60000){
 return page.evaluate(async(duration)=>{
 const frames:number[]=[];let previous=0;const start=performance.now();
 await new Promise<void>(resolve=>{function tick(now:number){if(previous)frames.push(now-previous);previous=now;if(now-start>=duration)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 const sorted=frames.slice().sort((a,b)=>a-b);const total=frames.reduce((a,b)=>a+b,0);
 const q=(p:number)=>sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]??0;
 return {frames:frames.length,fps:total?1000*frames.length/total:0,p95Ms:q(.95),p99Ms:q(.99),spikesOver50Ms:frames.filter(x=>x>50).length,elapsedMs:performance.now()-start};
 },durationMs);
}
