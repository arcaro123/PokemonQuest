import type {Platform} from './level1';
const routes:Record<number,number[][]>={
1:[[195,540,220],[465,450,230],[715,540,200]],
2:[[130,550,210],[375,450,230],[660,350,230],[360,290,230]],
3:[[170,555,200],[400,455,225],[690,350,210],[365,245,230]],
4:[[90,550,215],[340,460,210],[625,365,220],[390,260,220]],
5:[[125,555,220],[385,465,205],[660,370,210],[400,270,205],[345,170,170]],
6:[[180,560,190],[400,455,195],[665,355,210],[390,250,195],[550,160,160]],
7:[[110,555,215],[385,465,185],[650,370,220],[400,265,185],[340,165,160]],
8:[[190,555,195],[405,460,200],[675,365,190],[395,265,200],[550,165,170]],
9:[[100,550,185],[340,455,180],[610,360,195],[410,260,180],[335,155,150],[810,510,165]],
10:[[175,560,170],[390,460,175],[660,360,175],[435,255,170],[345,150,155],[815,520,155]]};
export const HUD_RESERVED:Platform[]=[{x:0,y:0,width:310,height:270},{x:754,y:0,width:270,height:145},{x:310,y:0,width:444,height:100}];
export const overlaps=(a:Platform,b:Platform)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
export function regionalPlatforms(level:number,variant=1):Platform[]{
 if(!routes[level]||![0,1,2].includes(variant))throw new RangeError('Unsupported level or variant');
 const out:Platform[]=[];let left=0;const gap=Math.min(125,62+Math.max(0,level-5)*12);const centers=level<5?[]:level<8?[500]:[365,710];
 for(const c of centers){out.push({x:left,y:670,width:c-Math.floor(gap/2)-left,height:50});left=c+Math.floor(gap/2);}
 out.push({x:left,y:670,width:1024-left,height:50});
 routes[level].forEach(([x,y,width],i)=>{const p={x:x+(variant-1)*12*(i%2? -1:1),y,width,height:30};const footprint=()=>({x:p.x,y:p.y-52,width:p.width,height:82});if(HUD_RESERVED.some(z=>overlaps(z,footprint())))p.x=x;if(!HUD_RESERVED.some(z=>overlaps(z,footprint())))out.push(p);});
 return out;
}
export function collectibles(platforms:Platform[],enemies:Platform[]=[],rng:()=>number=Math.random){
 const groups=platforms.map(p=>{const candidates:Platform[]=[];for(let x=Math.max(12,p.x+8);x<=Math.min(972,p.x+p.width-48);x+=24){const b={x,y:p.y-52,width:40,height:40};if(b.y>=0&&![...HUD_RESERVED,...platforms,...enemies].some(z=>overlaps(b,z)))candidates.push(b);}for(let i=candidates.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}return {y:p.y,candidates};}).filter(g=>g.candidates.length).sort((a,b)=>a.y-b.y);
 const balls:Platform[]=[];for(const spacing of [60,48,44]){while(balls.length<8){let added=false;for(const g of groups){const i=g.candidates.findIndex(b=>balls.every(q=>(q.x-b.x)**2+(q.y-b.y)**2>=spacing**2));if(i>=0){balls.push(g.candidates.splice(i,1)[0]);added=true;if(balls.length===8)return balls.map(b=>({x:b.x+20,y:b.y+20}));}}if(!added)break;}}return balls.map(b=>({x:b.x+20,y:b.y+20}));
}
export function exitFor(platforms:Platform[],playerX:number){const options:Platform[]=[];for(const p of platforms.filter(p=>p.y===670)){for(let x=p.x+12;x<p.x+p.width-60;x+=32){const d={x,y:594,width:48,height:76};if(Math.abs(x+24-playerX)>=125&&!platforms.some(q=>q!==p&&overlaps(q,d)))options.push(d);}}return options.sort((a,b)=>Math.abs(b.x+24-playerX)-Math.abs(a.x+24-playerX))[0]??null;}
