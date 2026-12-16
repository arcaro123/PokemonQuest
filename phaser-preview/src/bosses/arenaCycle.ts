import type {Difficulty} from '../enemies/roster';
export type ArenaStage='intact'|'damaged'|'warning'|'hidden'|'returning';
export class ArenaCycle{
 stage:ArenaStage='intact';until=0;
 constructor(readonly difficulty:Difficulty){}
 update(ratio:number,now:number,dead=false):ArenaStage{
 if(this.difficulty==='facil')return this.stage;
 if(dead){if(this.stage!=='intact')this.stage='damaged';return this.stage;}
 if(this.stage==='intact'&&ratio<=.75){this.stage='damaged';this.until=now+8000;}
 else if(this.stage==='damaged'&&now>=this.until){this.stage='warning';this.until=now+2500;}
 else if(this.stage==='warning'&&now>=this.until){this.stage='hidden';this.until=now+(this.difficulty==='dificil'?7000:5000);}
 else if(this.stage==='hidden'&&now>=this.until){this.stage='returning';this.until=now+2000;}
 else if(this.stage==='returning'&&now>=this.until){this.stage='damaged';this.until=now+12000;}
 return this.stage;
 }
}
export const damagedWidth=(width:number)=>Math.max(90,Math.floor(width*.55));
