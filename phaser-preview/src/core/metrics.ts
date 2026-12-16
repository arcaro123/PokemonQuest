export class FrameMetrics {
 private samples:number[]=[]; private start=0;
 begin(){this.samples=[];this.start=performance.now();}
 add(ms:number){if(Number.isFinite(ms)&&ms>0&&this.samples.length<36000)this.samples.push(ms);}
 report(){const s=[...this.samples].sort((a,b)=>a-b),n=s.length;const q=(p:number)=>n?s[Math.min(n-1,Math.ceil(n*p)-1)]:null;return {frames:n,elapsedMs:performance.now()-this.start,fps:n?1000*n/s.reduce((a,b)=>a+b,0):null,p95Ms:q(.95),p99Ms:q(.99),over50ms:s.filter(x=>x>50).length};}
}
