import type {Difficulty} from '../enemies/roster';
export type BossAttack='orb'|'fan'|'wave'|'meteors'|'dash'|'homing'|'burst'|'summon';
const pools:Record<Difficulty, BossAttack[][]>={
 facil:[['orb','fan','wave'],['orb','fan','wave','meteors']],
 normal:[['orb','fan','meteors','wave'],['orb','fan','meteors','wave','dash','homing'],['fan','meteors','wave','dash','homing','burst']],
 dificil:[['orb','fan','meteors','wave','dash'],['orb','fan','meteors','wave','dash','homing','burst','summon'],['fan','meteors','wave','dash','homing','burst','summon'],['fan','meteors','wave','dash','homing','burst','summon']]
};
export function attackPool(d:Difficulty,phase:number,last:string='',minions=0){return pools[d][Math.max(0,Math.min(pools[d].length-1,phase-1))].filter(k=>k!==last&&(k!=='summon'||minions<3));}
export const windup=(d:Difficulty)=>({facil:980,normal:700,dificil:560}[d]);
export function steer(vx:number,vy:number,dx:number,dy:number,dt:number){const speed=Math.hypot(vx,vy),a=Math.atan2(vy,vx),target=Math.atan2(dy,dx),diff=Math.atan2(Math.sin(target-a),Math.cos(target-a)),b=a+Math.max(-2.2*dt,Math.min(2.2*dt,diff));return {vx:Math.cos(b)*speed,vy:Math.sin(b)*speed};}
