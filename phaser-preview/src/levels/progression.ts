export const FINAL_LEVEL=11;
export const nextLevel=(level:number)=>Number.isInteger(level)&&level>=1&&level<FINAL_LEVEL?level+1:null;
export function levelURL(current:string,level:number,variant:number){
 if(!Number.isInteger(level)||level<1||level>FINAL_LEVEL)throw new RangeError('Invalid level');
 const url=new URL(current);url.searchParams.set('level',String(level));url.searchParams.set('variant',String(((variant%3)+3)%3));return url.href;
}
export class LevelTransition{
 private locked=false;
 claim(completed:boolean){if(!completed||this.locked)return false;this.locked=true;return true;}
}
