import type Phaser from 'phaser';
type Particle={x:number;y:number;vx:number;vy:number;life:number;max:number;color:number;size:number;gravity:number};
export class CombatEffects {
 private particles:Particle[]=[];
 private graphics:Phaser.GameObjects.Graphics;
 constructor(scene:Phaser.Scene){this.graphics=scene.add.graphics().setDepth(7);}
 burst(x:number,y:number,color:number,count:number,speed=100,life=240,size=3,gravity=0){
  for(let i=0;i<count&&this.particles.length<160;i++){const angle=Math.random()*Math.PI*2;const v=speed*(.3+Math.random()*.7);this.particles.push({x,y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,life,max:life,color,size,gravity});}
 }
 update(delta:number){const dt=Math.min(delta,50)/1000;this.graphics.clear();for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life-=delta;if(p.life<=0){this.particles.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.gravity*dt;this.graphics.fillStyle(p.color,p.life/p.max).fillRect(Math.round(p.x),Math.round(p.y),p.size,p.size);}}
 get count(){return this.particles.length;}
}
