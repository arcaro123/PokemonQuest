import type Phaser from 'phaser';
import type {Platform} from '../levels/level1';
export const palettes=[[0x182a26,0x2e422f,0x4d5d39,0x7c944a,0xaeb869],[0x1d3643,0x35535b,0x5b7470,0x96a48b,0xcfd1ab],[0x1c1c3a,0x33305c,0x534685,0x8675b9,0x6cd9eb],[0x273b56,0x466484,0x7296b9,0xc1daed,0xf1f6fa],[0x251b2a,0x402a36,0x634045,0xa3573f,0xfaa03f],[0x232439,0x403f52,0x5e5d6f,0x928b91,0xc5af7c]];
export function supportFor(platforms:Platform[]){return platforms.filter(q=>q.height<50&&q.width>=120&&q.x>=0&&q.x+q.width<=1024&&670-q.y-q.height>=90&&670-q.y-q.height<=250&&platforms.some(f=>f.y===670&&f.x<=q.x+14&&f.x+f.width>=q.x+q.width-14)).sort((a,b)=>b.width-a.width||b.y-a.y)[0];}
function rng(seed:number){let n=seed>>>0;return (a:number,b:number)=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return a+Math.floor(n/4294967296*(b-a+1));};}
type Point=[number,number];
const points=(p:Point[])=>p.map(([x,y])=>({x,y}));
function art(scene:Phaser.Scene,key:string,w:number,h:number,paint:(g:Phaser.GameObjects.Graphics)=>void,x:number,y:number,depth:number){if(!scene.textures.exists(key)){const g=scene.make.graphics({x:0,y:0},false);paint(g);g.generateTexture(key,w,h);g.destroy();}return scene.add.image(x,y,key).setOrigin(0).setDisplaySize(w*2,h*2).setDepth(depth);}
export function drawTerrain(scene:Phaser.Scene,p:Platform,region:number,level:number){
 const w=Math.ceil(p.width/2),h=Math.ceil(p.height/2),seed=level*1000003+p.x*131+p.y*313+p.width*17+p.height;const random=rng(seed);const [dark,mid,rock,cap,accent]=palettes[region];
 return art(scene,'terrain-'+region+'-'+seed,w,h,g=>{
 const poly=(color:number,a:Point[])=>g.fillStyle(color).fillPoints(points(a),true);
 const line=(color:number,a:Point[])=>g.lineStyle(1,color).strokePoints(points(a),false);
 const bottom:Point[]=[[0,h-2]];for(let x=0;x<w;){x=Math.min(w,x+random(5,16));bottom.push([x,p.height===50?h-1:h-random(1,5)]);}
 poly(dark,[[0,0],[w,0],...bottom.reverse()]);
 for(let x=0;x<w;){const n=random(9,27),end=Math.min(w-1,x+n),y=random(2,Math.max(2,h/2|0));poly(random(0,9)<3?rock:mid,[[x,2],[end,2],[Math.max(x,end-3),Math.min(h-6,y+5)],[Math.min(end,x+(n/3|0)),Math.min(h-6,y+7)],[x,y]]);if(end-x>4)line(dark,[[end-2,3],[end-5,y],[end-1,Math.min(h-6,y+7)]]);x+=n;}
 for(let i=0;i<Math.max(1,w/9);i++){const x=random(0,w-1),y=random(3,h-6);if(region===2||region===3){const n=random(2,5);poly(accent,[[x,y],[Math.min(w-1,x+n),Math.max(2,y-n)],[Math.min(w-1,x+n+1),y],[x,Math.min(h-6,y+2)]]);}else if(region===4)line(accent,[[x,3],[Math.min(w-1,x+3),y],[Math.max(0,x-1),Math.min(h-6,y+3)]]);else line(region===0?cap:rock,[[x,y],[Math.min(w-1,x+random(2,7)),region===0?2:y]]);}
 g.fillStyle(dark).fillRect(0,2,w,2);g.fillStyle(cap).fillRect(0,0,w,2);for(let x=0;x<w;){const n=random(3,13);g.fillStyle(random(0,4)===0?accent:cap).fillRect(x,1,Math.min(w-x,n),1);x+=n;}
 },p.x,p.y,0).setDisplaySize(p.width,p.height);
}
export function drawStructure(scene:Phaser.Scene,p:Platform,region:number,level:number){
 const w=Math.floor((p.width-20)/2),h=Math.floor((670-p.y-p.height)/2),[dark,mid,rock,cap,accent]=palettes[region],random=rng(level*100003+p.x*131+p.y);
 return art(scene,'structure-'+level+'-'+p.x+'-'+p.y,w,h,g=>{
 for(const ratio of [.22,.78]){const cx=Math.floor(w*ratio),bw=Math.min(18,Math.max(4,w/7|0));g.fillStyle(dark).fillPoints(points([[cx-bw,0],[cx+bw,0],[cx+bw/2,h/3],[cx+bw+4,h],[cx-bw-4,h],[cx-bw/2,h/2]]),true);g.fillStyle(mid).fillPoints(points([[cx-bw+3,2],[cx+bw-2,2],[cx+bw/2,h-5],[cx-bw+2,h-5]]),true);
 for(let y=5;y<h-5;y+=random(7,12)){const x=cx+random(-4,4);if(region===2||region===3){g.fillStyle(rock).fillPoints(points([[x-2,y+3],[x,y-4],[x+4,y],[x+2,y+5]]),true);g.lineStyle(1,accent).lineBetween(x,y-3,x+2,y);}else if(region===1||region===5)g.lineStyle(1,rock).lineBetween(cx-bw+2,y,cx+bw-2,y);else g.lineStyle(1,region===4?accent:cap).strokePoints(points([[x,y-3],[x-2,y],[x+2,y+4]]),false);}}
 g.fillStyle(rock).fillPoints(points([[0,0],[w,0],[w*.82,h*.12],[w*.62,3],[w*.37,h*.10],[w*.15,h*.14]]),true);
 if(region===1||region===5){g.lineStyle(3,rock).beginPath().arc(w/2,h*.33,w*.28,Math.PI,0,false).strokePath();g.fillStyle(cap).fillRect(w*.12,0,w*.76,2);}
 else if(region===0){for(const x of [w*.22,w*.78])g.lineStyle(2,cap).strokePoints(points([[x,0],[x-3,h*.17],[x+2,h*.32],[x-1,h*.46]]),false);}
 else if(region===2||region===3){for(const x of [w*.22,w*.78])g.fillStyle(accent).fillPoints(points([[x,2],[x+5,9],[x,17],[x-5,9]]),true);}
 else if(region===4){for(const x of [w*.22,w*.78])g.lineStyle(2,accent).strokePoints(points([[x,2],[x-3,9],[x+3,17],[x,24]]),false);}
 },p.x+10,p.y+p.height,-1);
}
export function drawDecoration(scene:Phaser.Scene,x:number,y:number,region:number,size:number,variant:number){
 const n=size/2|0,[dark,mid,rock,cap,accent]=palettes[region],random=rng(region*123+variant*17+size);
 return art(scene,'decor-'+region+'-'+size+'-'+variant,n,n,g=>{
 for(const ratio of (variant===0?[.25,.5,.75]:variant===1?[.35,.67]:[.5])){const cx=n*ratio|0,h=random(Math.max(3,n/3|0),n-2);
 if(region===2||region===3){const w=Math.max(2,n/6|0);g.fillStyle(mid).fillPoints(points([[cx-w,n-2],[cx-w,n-h+3],[cx,n-h],[cx+w,n-h+4],[cx+w,n-2]]),true);g.fillStyle(cap).fillPoints(points([[cx,n-h],[cx+w,n-h+4],[cx+w,n-2],[cx,n-3]]),true);g.lineStyle(1,accent).lineBetween(cx,n-h+1,cx,n-4);}
 else if(region===0||region===1){g.lineStyle(2,rock).lineBetween(cx,n-2,cx,n-h);if(variant===1){g.fillStyle(accent).fillRect(cx-2,n-h-2,5,4);g.fillStyle(cap).fillRect(cx,n-h-1,2,2);}else g.fillStyle(region===0?cap:accent).fillPoints(points([[cx-3,n-h+2],[cx,n-h-2],[cx+3,n-h+2]]),true);}
 }
 if(region===4||region===5){g.fillStyle(dark).fillPoints(points([[1,n-2],[3,n/2],[n/2,2],[n-2,n/2],[n-1,n-2]]),true);g.fillStyle(mid).fillPoints(points([[n/2,3],[n-3,n/2],[n-2,n-2],[n/2,n-3]]),true);g.lineStyle(1,accent).strokePoints(points([[n/2,3],[n/2-2,n/2],[n/2+2,n-3]]),false);}
 },x-size/2,y-size,1);
}
