import type {Platform} from './level1';
import {overlaps} from './regional';
type Hazard={x:number;y:number;fallAt:number};
export class SkyHazards {
 readonly items:Hazard[]=[];
 private next=6500;
 constructor(private level:number,private platforms:Platform[],private rng= Math.random){}
 update(now:number,delta:number,player:Platform):boolean{
 if(this.level<4||this.level>10)return false;
 if(now>=this.next){this.items.push({x:330+Math.floor(this.rng()*385),y:-28,fallAt:now+1100});this.next=now+Math.max(3900,10500-this.level*560);}
 let hit=false;
 for(let i=this.items.length-1;i>=0;i--){const h=this.items[i];if(now<h.fallAt)continue;h.y+=(3.8+this.level*.32)*Math.min(delta,50)*.06;const rect={x:h.x-12,y:h.y,width:24,height:28};if(overlaps(rect,player)){hit=true;this.items.splice(i,1);}else if(h.y>720||this.platforms.some(p=>overlaps(p,rect)))this.items.splice(i,1);}
 return hit;
 }
}
