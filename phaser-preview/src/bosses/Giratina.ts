import {worldHeight} from '../core/heights';
import Phaser from 'phaser';
import {animateEnemy, enemyScale, fadeSpirit, spirits, type Species} from '../enemies/appearance';
import {createHealth,positionHealthBars} from '../enemies/health';
import type {Difficulty} from '../enemies/roster';
import {attackPool,windup,steer,type BossAttack} from './attacks';
import {BossHealth} from './model';
import {legacy} from '../core/config';
type Shot={x:number;y:number;vx:number;vy:number;size:number;until:number;warnUntil:number;homingUntil:number};
type Minion={species:Species;sprite:Phaser.GameObjects.Image;health:Phaser.GameObjects.Image;bounds:Phaser.Geom.Rectangle;dir:number;baseY:number;born:number};
export class Giratina{
 readonly health:BossHealth;readonly sprite:Phaser.GameObjects.Image;private art:Phaser.GameObjects.Graphics;private label:Phaser.GameObjects.Text;
 private summonCount=0;
 private shots:Shot[]=[];private minions:Minion[]=[];private pending:{kind:BossAttack;at:number}|null=null;private dashUntil=0;private dashDir=1;private burstLeft=0;private burstAt=0;private dir=-1;private next=2500;private last='';private started:number;private hitAt=-10000;private finished=false;private deathBlast=false;
 static preload(scene:Phaser.Scene){for(let i=1;i<=4;i++)scene.load.image('boss'+i,legacy('assets/giratina_'+i+'.png'));}
 constructor(private scene:Phaser.Scene,readonly difficulty:Difficulty,remaining?:number){this.health=new BossHealth(difficulty,remaining);this.started=scene.time.now;this.sprite=scene.add.image(679,550,'boss1').setScale(worldHeight('Giratina')/76).setOrigin(.5,2/3).setDepth(3);this.art=scene.add.graphics().setDepth(9);this.label=scene.add.text(512,24,'GIRATINA',{fontSize:'24px',fontStyle:'bold',color:'#f4deff',stroke:'#211331',strokeThickness:4}).setOrigin(.5,0).setDepth(20);}
 clearProjectiles(){this.shots=[];this.burstLeft=0;}
 hit(damage:number,now:number){const before=this.health.phase;const accepted=this.health.hit(damage,now);if(this.health.phase!==before){this.shots=[];this.pending=null;this.dashUntil=0;this.burstLeft=0;this.scene.cameras.main.shake(500,.006);this.next=now-this.started+2400;}return accepted;}
 get attackState(){return {pending:this.pending?.kind??null,last:this.last,projectiles:this.shots.length,minions:this.minions.length,dashing:this.dashUntil>this.scene.time.now};}
 hitMinion(bounds:Phaser.Geom.Rectangle){const index=this.minions.findIndex(m=>Phaser.Geom.Intersects.RectangleToRectangle(bounds,m.bounds));if(index<0)return false;fadeSpirit(this.minions[index].sprite);this.minions[index].sprite.destroy();this.minions.splice(index,1);return true;}
 update(now:number,delta:number,player:Phaser.Physics.Arcade.Sprite,onHit:()=>void,onWin:()=>void,bounds:Phaser.Geom.Rectangle){
 const h=this.health,t=now-this.started,dt=Math.min(delta,50)/1000;this.art.clear();
 const w=540;this.art.fillStyle(0x221a31,.95).fillRoundedRect(512-w/2-3,60,w+6,21,5);this.art.fillStyle(0xa846a0).fillRect(512-w/2,63,w*h.hp/h.max,15);this.label.setText('GIRATINA · FASE '+h.phase+' · '+h.hp+'/'+h.max);
 if(h.deadAt!==null){this.shots=[];for(const m of this.minions)m.sprite.destroy();this.minions=[];const age=now-h.deadAt;this.sprite.setAlpha(Math.max(0,1-age/4600)*(Math.floor(age/95)%2===0?.8:1));this.sprite.setTint(0xe4b2ff);if(age<3000){this.art.lineStyle(3,0xf5c1ff,Math.max(0,1-age/3000)).strokeCircle(this.sprite.x,this.sprite.y,45+age*.06);}else{if(!this.deathBlast){this.deathBlast=true;this.scene.cameras.main.flash(240,232,185,255);this.scene.cameras.main.shake(650,.012);}const p=(age-3000)/1600;for(let i=0;i<16;i++){const a=i*Math.PI/8;this.art.fillStyle(0xe4b2ff,Math.max(0,1-p)).fillCircle(this.sprite.x+Math.cos(a)*p*260,this.sprite.y+Math.sin(a)*p*180,Math.max(1,8*(1-p)));}}if(age>=4600&&!this.finished){this.finished=true;onWin();}return;}
 const frame='boss'+(1+Math.floor(t/500)%4);if(this.sprite.texture.key!==frame)this.sprite.setTexture(frame).setScale(worldHeight('Giratina')/76).setOrigin(.5,2/3);
 this.sprite.setAlpha(now<h.flashUntil&&Math.floor(now/55)%2===0?.45:1);this.sprite.setFlipX(this.dir>0);
 if(now<h.roarUntil){this.art.lineStyle(3,0xda8bff,.7).strokeCircle(this.sprite.x,this.sprite.y,135+Math.sin(now/80)*12);return;}
 const speed=(now<this.dashUntil?({facil:0,normal:660,dificil:840}[this.difficulty]):60)*({facil:.8,normal:1,dificil:1.15}[this.difficulty])*(1+.12*(h.phase-1));if(!this.pending)this.sprite.x+=(now<this.dashUntil?this.dashDir:this.dir)*speed*dt;if(this.sprite.x<175){this.sprite.x=175;this.dir=1;this.dashUntil=0;}if(this.sprite.x>849){this.sprite.x=849;this.dir=-1;this.dashUntil=0;}
 const pm={facil:.8,normal:1,dificil:1.2}[this.difficulty],x=this.sprite.x,y=this.sprite.y-60,dir=player.x<x?-1:1;
 const add=(x:number,y:number,vx:number,vy:number,size=14,warnUntil=0,homingUntil=0)=>{if(this.shots.length<64)this.shots.push({x,y,vx,vy,size,until:now+6500,warnUntil,homingUntil});};
 if(!this.pending&&t>=this.next&&now>=this.dashUntil&&this.burstLeft===0){const choices=attackPool(this.difficulty,h.phase,this.last,this.minions.length);this.pending={kind:choices[Math.floor(Math.random()*choices.length)],at:now+windup(this.difficulty)};}
 if(this.pending&&now<this.pending.at){this.art.lineStyle(3,0xf5b95f,.8).strokeCircle(x,y,24+Math.sin(now/70)*5);if(this.pending.kind==='dash')this.art.lineStyle(2,0xf5b95f,.6).lineBetween(x,650,dir>0?1024:0,650);}
 if(this.pending&&now>=this.pending.at){const kind=this.pending.kind;this.pending=null;this.last=kind;this.next=t+Math.max(950,2300-(h.phase-1)*250)*({facil:1.4,normal:1,dificil:.75}[this.difficulty]);
 if(kind==='orb'){for(const yy of h.phase===1?[644]:[644,560])add(x+dir*150,yy,dir*300*pm,0);}
 else if(kind==='fan'){const n=({facil:[3,4],normal:[3,5,7],dificil:[5,6,8,10]}[this.difficulty])[h.phase-1],a=Math.atan2(player.y-y,player.x-x);for(let i=0;i<n;i++){const ang=a+(i-(n-1)/2)*.28;add(x,y,Math.cos(ang)*340*pm,Math.sin(ang)*340*pm);}}
 else if(kind==='wave'){for(const d of h.phase>=2?[-1,1]:[dir])add(x+d*150,654,d*(5+h.phase)*60*pm,0,20);}
 else if(kind==='meteors'){const n=({facil:[3,4],normal:[4,6,8],dificil:[5,7,9,12]}[this.difficulty])[h.phase-1],warn={facil:1200,normal:900,dificil:700}[this.difficulty];for(let i=0;i<n;i++)add(i===0?player.x:40+Math.random()*944,-30,0,540*pm,14,now+Math.max(450,warn-60*(h.phase-1))+i*110);}
 else if(kind==='homing'){const n=(this.difficulty==='dificil'?[1,1,2,3]:[1,1,2])[h.phase-1],a=Math.atan2(player.y-y,player.x-x);for(let i=0;i<n;i++){const ang=a+(i-(n-1)/2)*.55;add(x,y,Math.cos(ang)*250*pm,Math.sin(ang)*250*pm,14,0,now+1800+250*i);}}
 else if(kind==='dash'){this.dashDir=dir;this.dashUntil=now+1000;this.scene.cameras.main.shake(250,.004);}
 else if(kind==='burst'){this.burstLeft=(this.difficulty==='dificil'?[3,4,5,6]:[3,3,4])[h.phase-1];this.burstAt=now;}
 else if(kind==='summon'){for(let i=0;i<Math.min(3-this.minions.length,h.phase===4?3:2);i++){const d=i%2===0?1:-1,baseY=210+i*45;
 const species=spirits[this.summonCount++%spirits.length];
 const sprite=this.scene.add.image(d>0?30:994,baseY,species,0).setDepth(5).setFlipX(d<0);
 sprite.setScale(enemyScale(species,'sine'));
 const bounds=new Phaser.Geom.Rectangle(sprite.x-18,baseY-18,36,36);
 this.minions.push({species,sprite,bounds,health:createHealth(sprite,1),dir:d,baseY,born:now});}}
 }
 if(this.burstLeft>0&&now>=this.burstAt){const a=Math.atan2(player.y-y,player.x-x);add(x,y,Math.cos(a)*400*pm,Math.sin(a)*400*pm);this.burstLeft--;this.burstAt=now+190;}

 const harm=()=>{if(now>=this.hitAt+1400){this.hitAt=now;onHit();}};
 if(Phaser.Geom.Intersects.RectangleToRectangle(bounds,this.sprite.getBounds()))harm();
 for(const m of this.minions){m.sprite.x+=m.dir*155*pm*dt;if(m.sprite.x<20){m.sprite.x=20;m.dir=1;}if(m.sprite.x>1004){m.sprite.x=1004;m.dir=-1;}m.sprite.y=m.baseY+Math.sin((now-m.born)/260)*28;animateEnemy(m.sprite,m.species,m.dir,now-m.born,Math.hypot(m.sprite.x-player.x,m.sprite.y-player.y)<130);
 m.bounds.setPosition(m.sprite.x-18,m.sprite.y-18);
 if(Phaser.Geom.Intersects.RectangleToRectangle(bounds,m.bounds))harm();}
 positionHealthBars(this.minions);
 this.shots=this.shots.filter(q=>{if(now>=q.until)return false;if(now<q.warnUntil){this.art.lineStyle(2,0xf6b461,.85).strokeRect(q.x-14,644,28,20);return true;}if(now<q.homingUntil)Object.assign(q,steer(q.vx,q.vy,player.x-q.x,player.y-q.y,dt));q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.x< -80||q.x>1104||q.y>800||q.y< -100)return false;this.art.fillStyle(0x8c38bc,.65).fillCircle(q.x,q.y,q.size+4);this.art.fillStyle(0xe4b2ff).fillCircle(q.x,q.y,q.size);if(Phaser.Geom.Intersects.CircleToRectangle(new Phaser.Geom.Circle(q.x,q.y,q.size),bounds)){harm();return false;}return true;});
 }
}
