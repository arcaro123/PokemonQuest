import type Phaser from 'phaser';
import type {Platform} from '../levels/level1';
export function cloudPlatform(level:number,p:Platform,platforms:Platform[]):boolean{
 const region=Math.floor((level-1)/2);
 const supports=platforms.filter(q=>q.height<50&&q.width>=120&&q.x>=0&&q.x+q.width<=1024&&670-q.y-q.height>=90&&670-q.y-q.height<=250&&platforms.some(f=>f.y===670&&f.x<=q.x+14&&f.x+f.width>=q.x+q.width-14)).sort((a,b)=>b.width-a.width||b.y-a.y);
 return (region===1||region===3)&&p.height<50&&p.y<420&&p!==supports[0];
}
export function drawCloudPlatform(scene:Phaser.Scene,p:Platform,region:number){
 const g=scene.add.graphics().setPosition(p.x,p.y);const shadow=region===1?0x668ba3:0x7093ba,mid=region===1?0xaecbdc:0xb5cfe6,light=region===1?0xddebef:0xe7f3fa;
 let seed=(p.x*131+p.y*313+p.width*17+region*1000003)>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const outline=[{x:0,y:0},{x:p.width,y:0},{x:p.width,y:p.height/2}];for(let x=p.width;x>0;){x=Math.max(0,x-2*(3+Math.floor(rand()*8)));outline.push({x,y:p.height+2*Math.floor(rand()*10)-6});}outline.push({x:0,y:p.height/2});
 g.fillStyle(shadow).fillPoints(outline,true);
 for(let x=0;x<p.width;){const span=Math.min(p.width-x,14+2*Math.floor(rand()*13));const low=14+2*Math.floor(rand()*9);g.fillStyle(mid).fillPoints([{x,y:0},{x:x+span,y:0},{x:x+span,y:low-6},{x:x+span-4,y:low},{x:x+4,y:low},{x,y:low-6}],true);g.lineStyle(2,light).lineBetween(x,0,x+span,0);x+=span;}
 return g;
}
