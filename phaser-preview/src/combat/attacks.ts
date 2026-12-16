export type CharacterName='Pikachu'|'Jolteon'|'Flareon';
export interface Attack {kind:string;width:number;height:number;speed:number;lifeMs:number;damage:number;pierce:boolean;follow:boolean;splash:number;cooldown:number;color:number}
const base=(kind:string,width:number,height:number,speed:number,frames:number,color:number):Attack=>({kind,width,height,speed:speed*60,lifeMs:frames*1000/60,damage:1,pierce:false,follow:false,splash:0,cooldown:800,color});
export function basic(name:CharacterName):Attack {return name==='Pikachu'?base('spark',28,18,13,45,0xffe628):name==='Jolteon'?base('needle',34,14,17,40,0x78c8ff):base('ember',24,24,8,55,0xff781e);}
export function special(name:CharacterName,level:number):Attack|null {if(!Number.isInteger(level)||level<1||level>3)return null;const i=level-1;if(name==='Pikachu')return {...base('bolt',220+60*i,54,0,16,0xffe628),damage:[1,2,3][i],pierce:true,follow:true,cooldown:1500-150*i};if(name==='Jolteon')return {...base('ring',34,72,14+level,70,0x78c8ff),damage:[1,1,2][i],pierce:true,cooldown:1300-150*i};return {...base('fire',26+4*level,26+4*level,9,80,0xff781e),damage:[1,2,2][i],splash:[0,70,110][i],cooldown:1700-150*i};}

export function attackOrigin(px:number,py:number,dir:number,spec:Attack){return {x:px+dir*(spec.follow?10+spec.width/2:spec.kind==='ring'||spec.kind==='fire'?24:20),y:py};}
export function inSplash(x:number,y:number,otherX:number,otherY:number,radius:number){return radius>0&&Math.hypot(x-otherX,y-otherY)<=radius;}
