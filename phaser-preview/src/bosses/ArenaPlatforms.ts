import Phaser from 'phaser';
import {interactionArea} from '../player/interaction';
import type {Difficulty} from '../enemies/roster';
import type {Platform} from '../levels/level1';
import {ArenaCycle,damagedWidth} from './arenaCycle';
import {drawTerrain} from '../biomes/terrain';
type Ledge={platform:Platform;body:Phaser.Physics.Arcade.Image;art:Phaser.GameObjects.Image};
export class ArenaPlatforms{
 private cycle:ArenaCycle;private ledges:Ledge[]=[];private marks:Phaser.GameObjects.Graphics;private caption:Phaser.GameObjects.Text;
 constructor(private scene:Phaser.Scene,difficulty:Difficulty){this.cycle=new ArenaCycle(difficulty);this.marks=scene.add.graphics().setDepth(6);this.caption=scene.add.text(512,103,'',{fontSize:'19px',color:'#ffcf90',stroke:'#211331',strokeThickness:4}).setOrigin(.5).setDepth(19);}
 add(platform:Platform,body:Phaser.Physics.Arcade.Image,art:Phaser.GameObjects.Image){this.ledges.push({platform,body,art});}
 get stage(){return this.cycle.stage;}
 update(ratio:number,now:number,dead:boolean,player:Phaser.Physics.Arcade.Sprite){
 const old=this.cycle.stage,next=this.cycle.update(ratio,now,dead);this.marks.clear();
 if(old!==next){
 for(const l of this.ledges){
 const p=l.platform,w=damagedWidth(p.width),cx=p.x+p.width/2;
 if(old==='intact'){l.art.destroy();l.art=drawTerrain(this.scene,{...p,x:cx-w/2,width:w},5,11);l.body.setDisplaySize(w,p.height).refreshBody();}
 const visible=next==='damaged'||next==='warning';
 // Never re-enable a platform intersecting the player. It can reappear once clear.
 l.art.setVisible(visible);(l.body.body as Phaser.Physics.Arcade.StaticBody).enable=visible&&!Phaser.Geom.Intersects.RectangleToRectangle(interactionArea(player),l.body.getBounds());
 }
 if(next==='hidden'||old==='intact')this.scene.cameras.main.shake(450,.007);
 }
 const visible=next==='intact'||next==='damaged'||next==='warning';
 if(visible)for(const l of this.ledges){const b=l.body.body as Phaser.Physics.Arcade.StaticBody;if(!b.enable&&!Phaser.Geom.Intersects.RectangleToRectangle(interactionArea(player),l.body.getBounds()))b.enable=true;}
 if(next==='warning'||next==='returning'){this.caption.setText(next==='warning'?'Les plataformes desapareixeran!':'Les plataformes tornaran!');for(const l of this.ledges){const p=l.platform,w=damagedWidth(p.width);this.marks.lineStyle(2,0xf6b461,.4+.5*Math.abs(Math.sin(now/130))).strokeRect(p.x+(p.width-w)/2,p.y,w,p.height);}}
 else this.caption.setText('');
 }
}
