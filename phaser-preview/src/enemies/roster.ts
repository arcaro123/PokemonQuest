import {overlaps,HUD_RESERVED} from '../levels/regional';
import type {Platform} from '../levels/level1';
export type EnemyKind='patrol'|'sine'|'chaser'|'ground_chaser';
export type Difficulty='facil'|'normal'|'dificil';
export interface EnemySpawn {kind:EnemyKind;x:number;y:number;width:number;height:number;hp:number;left:number;right:number;phase:number}
const cycles:EnemyKind[][]=[['patrol','sine'],['sine','patrol'],['sine','chaser','sine'],['patrol','sine','chaser'],['chaser','patrol','sine'],['sine','chaser']];
export function difficultyFor(value:string|null):Difficulty{return value==='facil'||value==='dificil'?value:'normal';}
export function enemyCount(n:number,d:Difficulty,level:number){return Math.min(n,(d==='facil'?Math.ceil(n/2):d==='normal'?n-Math.min(2,Math.floor(n/2)):n)+Math.max(0,Math.floor((level-3)/2)));}
export function enemySpawns(level:number,platforms:Platform[],d:Difficulty):EnemySpawn[]{
 const region=Math.min(5,Math.floor((level-1)/2)),ledges=platforms.filter(p=>p.y<670),count=enemyCount(ledges.length,d,level),out:EnemySpawn[]=[];
 const free=(r:Platform)=>![...platforms,...HUD_RESERVED,...out.map(e=>({x:e.x-e.width/2,y:e.y-e.height/2,width:e.width,height:e.height}))].some(p=>overlaps(r,p));
 for(let i=0;i<count;i++){
 const p=ledges[(i+level)%ledges.length];let kind=cycles[region][i%cycles[region].length];if(kind==='chaser'&&d!=='dificil')kind='patrol';
 if(kind!=='sine'&&p.width<(kind==='patrol'?48:30)+20)kind='sine';
 const w=kind==='patrol'?48:30,h=kind==='patrol'?40:30;
 let x=p.x+p.width/2,y=p.y-h/2-6,left=p.x+w/2,right=p.x+p.width-w/2;
 if(kind==='sine'){
 const amp=Math.max(30,[30,42,26,38,22,32][region]);let found=false;
 for(let a=0;a<90&&!found;a++){const xx=350+(a*137+level*37+i*83)%610,yy=180+(a*71+i*53+level*19)%290;if(free({x:xx-w/2,y:yy-h/2-amp,width:w,height:h+amp*2})){x=xx;y=yy;left=350;right=990;found=true;}}
 if(!found)continue;
 }else if(!free({x:x-w/2,y:y-h/2,width:w,height:h}))continue;
 out.push({kind,x,y,width:w,height:h,hp:d==='facil'?kind==='patrol'?2:1:kind==='patrol'?3:2,left,right,phase:i*1.7});
 }
 if(level>=4&&level<=6){const p=platforms.filter(p=>p.y===670).sort((a,b)=>b.width-a.width)[0];if(p&&p.width>=100){const w=84,h=84,x=Math.max(p.x+w/2,Math.min(p.x+p.width-w/2,Math.max(420,p.x+p.width*.65)));out.push({kind:'ground_chaser',x,y:670-h/2,width:w,height:h,hp:d==='facil'?1:4,left:p.x+w/2,right:p.x+p.width-w/2,phase:0});}}
 return out;
}
