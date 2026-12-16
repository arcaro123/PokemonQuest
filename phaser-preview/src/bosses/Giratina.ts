import Phaser from 'phaser';
import type {Difficulty} from '../enemies/roster';
import {BossHealth} from './model';
import {legacy} from '../core/config';
type Shot={x:number;y:number;vx:number;vy:number;size:number;until:number;warnUntil:number};
export class Giratina{
 readonly health:BossHealth;readonly sprite:Phaser.GameObjects.Image;private art:Phaser.GameObjects.Graphics;private label:Phaser.GameObjects.Text;
 private shots:Shot[]=[];private dir=-1;private next=2500;private last='';private started:number;private hitAt=-10000;private finished=false;
 static preload(scene:Phaser.Scene){for(let i=1;i<=4;i++)scene.load.image('boss'+i,legacy('assets/giratina_'+i+'.png'));}
 constructor(private scene:Phaser.Scene,readonly difficulty:Difficulty){this.health=new BossHealth(difficulty);this.started=scene.time.now;this.sprite=scene.add.image(679,550,'boss1').setDisplaySize(290,260).setDepth(3);this.art=scene.add.graphics().setDepth(9);this.label=scene.add.text(512,24,'GIRATINA',{fontSize:'24px',fontStyle:'bold',color:'#f4deff',stroke:'#211331',strokeThickness:4}).setOrigin(.5,0).setDepth(20);}
 hit(damage:number,now:number){const before=this.health.phase;const accepted=this.health.hit(damage,now);if(this.health.phase!==before){this.shots=[];this.scene.cameras.main.shake(500,.006);this.next=now-this.started+2400;}return accepted;}
 update(now:number,delta:number,player:Phaser.Physics.Arcade.Sprite,onHit:()=>void,onWin:()=>void){
 const h=this.health,t=now-this.started,dt=Math.min(delta,50)/1000;this.art.clear();
 const w=540;this.art.fillStyle(0x221a31,.95).fillRoundedRect(512-w/2-3,60,w+6,21,5);this.art.fillStyle(0xa846a0).fillRect(512-w/2,63,w*h.hp/h.max,15);this.label.setText('GIRATINA · FASE '+h.phase+' · '+h.hp+'/'+h.max);
 if(h.deadAt!==null){this.shots=[];const age=now-h.deadAt;this.sprite.setAlpha(Math.max(0,1-age/4600));if(age>=4600&&!this.finished){this.finished=true;onWin();}return;}
 const frame='boss'+(1+Math.floor(t/500)%4);if(this.sprite.texture.key!==frame)this.sprite.setTexture(frame).setDisplaySize(290,260);
 this.sprite.setAlpha(now<h.flashUntil&&Math.floor(now/55)%2===0?.45:1);this.sprite.setFlipX(this.dir>0);
 if(now<h.roarUntil){this.art.lineStyle(3,0xda8bff,.7).strokeCircle(this.sprite.x,this.sprite.y,135+Math.sin(now/80)*12);return;}
 const speed=60*({facil:.8,normal:1,dificil:1.15}[this.difficulty])*(1+.12*(h.phase-1));this.sprite.x+=this.dir*speed*dt;if(this.sprite.x<175){this.sprite.x=175;this.dir=1;}if(this.sprite.x>849){this.sprite.x=849;this.dir=-1;}
 if(t>=this.next){const pool=h.phase===1?['orb','fan','wave']:['orb','fan','wave','meteors'];const choices=pool.filter(x=>x!==this.last);const kind=choices[Math.floor(Math.random()*choices.length)];this.last=kind;this.next=t+Math.max(950,2300-(h.phase-1)*250)*({facil:1.4,normal:1,dificil:.75}[this.difficulty]);
 const pm={facil:.8,normal:1,dificil:1.2}[this.difficulty],x=this.sprite.x,y=this.sprite.y-60,dir=player.x<x?-1:1;
 const add=(x:number,y:number,vx:number,vy:number,size=14,warnUntil=0)=>{if(this.shots.length<64)this.shots.push({x,y,vx,vy,size,until:now+6500,warnUntil});};
 if(kind==='orb'){for(const yy of h.phase===1?[644]:[644,560])add(x+dir*150,yy,dir*300*pm,0);}
 else if(kind==='fan'){const n=({facil:[3,4],normal:[3,5,7],dificil:[5,6,8,10]}[this.difficulty])[h.phase-1],a=Math.atan2(player.y-y,player.x-x);for(let i=0;i<n;i++){const ang=a+(i-(n-1)/2)*.28;add(x,y,Math.cos(ang)*340*pm,Math.sin(ang)*340*pm);}}
 else if(kind==='wave'){for(const d of h.phase>=2?[-1,1]:[dir])add(x+d*150,654,d*(5+h.phase)*60*pm,0,20);}
 else{const n=({facil:[3,4],normal:[4,6,8],dificil:[5,7,9,12]}[this.difficulty])[h.phase-1];for(let i=0;i<n;i++)add(i===0?player.x:40+Math.random()*944,-30,0,540*pm,14,now+900+i*110);}
 }
 const body=player.body!;const bounds=new Phaser.Geom.Rectangle(body.x,body.y,body.width,body.height);
 const harm=()=>{if(now>=this.hitAt+1400){this.hitAt=now;onHit();}};
 if(Phaser.Geom.Intersects.RectangleToRectangle(bounds,this.sprite.getBounds()))harm();
 this.shots=this.shots.filter(q=>{if(now>=q.until)return false;if(now<q.warnUntil){this.art.lineStyle(2,0xf6b461,.85).strokeRect(q.x-14,644,28,20);return true;}q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.x< -80||q.x>1104||q.y>800||q.y< -100)return false;this.art.fillStyle(0x8c38bc,.65).fillCircle(q.x,q.y,q.size+4);this.art.fillStyle(0xe4b2ff).fillCircle(q.x,q.y,q.size);if(Phaser.Geom.Intersects.CircleToRectangle(new Phaser.Geom.Circle(q.x,q.y,q.size),bounds)){harm();return false;}return true;});
 }
}
