import Phaser from 'phaser';
import {legacy} from '../core/config';
import {level1} from '../levels/level1';
import {FrameMetrics} from '../core/metrics';
export class PrototypeScene extends Phaser.Scene {
 private player!:Phaser.Physics.Arcade.Sprite;
 private keys!:Record<string,Phaser.Input.Keyboard.Key>;
 private floor!:Phaser.Physics.Arcade.StaticGroup;
 private balls!:Phaser.Physics.Arcade.StaticGroup;
 private hud!:Phaser.GameObjects.Text;
 private metrics=new FrameMetrics();
 private jumps=0;
 private collected=0;
 constructor(){super('prototype');}
 preload(){for(const [key,path] of Object.entries({background:'biomes/bioma0.jpg',ground:'biomes/tile0.png',ledge:'biomes/tile_float0.png',idle:'assets/pikachu.png',run1:'assets/pikachu_corre13.png',run2:'assets/pikachu_corre23.png',duck:'assets/baix.png',ball:'assets/pokeball.png',enemy:'assets/volador.png',decor:'biomes/decor_fulles.png'}))this.load.image(key,legacy(path));this.load.audio('pickup',legacy('assets/recollir_pokeball.ogg'));}
 create(){this.add.image(512,360,'background').setDisplaySize(1024,720);this.floor=this.physics.add.staticGroup();for(const p of level1.platforms){this.add.tileSprite(p.x,p.y,p.width,p.height,p.height===50?'ground':'ledge').setOrigin(0);const body=this.floor.create(p.x+p.width/2,p.y+p.height/2,'ground') as Phaser.Physics.Arcade.Image;body.setDisplaySize(p.width,p.height).refreshBody().setVisible(false);const b=body.body as Phaser.Physics.Arcade.StaticBody;b.checkCollision.down=false;b.checkCollision.left=false;b.checkCollision.right=false;}
 this.player=this.physics.add.sprite(120,630,'idle').setDisplaySize(40,40).setCollideWorldBounds(true);this.player.body!.setSize(this.player.width*.75,this.player.height*.75,true);this.physics.add.collider(this.player,this.floor,undefined,(_p,_floor)=>this.player.body!.velocity.y>=0&&(!this.keys?.S?.isDown||(_floor as Phaser.GameObjects.Image).y>=670),this);
 this.anims.create({key:'run',frames:[{key:'run1'},{key:'run2'}],frameRate:11,repeat:-1});this.keys=this.input.keyboard!.addKeys('LEFT,RIGHT,A,D,SPACE,UP,W,S,DOWN') as Record<string,Phaser.Input.Keyboard.Key>;
 this.balls=this.physics.add.staticGroup();for(const p of level1.collectibles){const b=this.balls.create(p.x,p.y,'ball') as Phaser.Physics.Arcade.Image;b.setDisplaySize(24,24).refreshBody();}
 this.hud=this.add.text(16,16,'',{fontSize:'22px',color:'#ffffff',backgroundColor:'#172235',padding:{x:12,y:8}}).setDepth(20);
 this.physics.add.overlap(this.player,this.balls,(_p,b)=>{(b as Phaser.Physics.Arcade.Image).disableBody(true,true);this.collected++;this.sound.play('pickup');});
 this.add.image(210,523,'decor').setDisplaySize(24,24);this.metrics.begin();this.events.on('shutdown',()=>console.info(this.metrics.report()));}
 update(_time:number,delta:number){this.metrics.add(delta);const k=this.keys,b=this.player.body!;const dx=Number(k.RIGHT.isDown||k.D.isDown)-Number(k.LEFT.isDown||k.A.isDown);this.player.setVelocityX(dx*360);if(dx)this.player.setFlipX(dx<0);if(b.blocked.down)this.jumps=0;const jump=Phaser.Input.Keyboard.JustDown(k.SPACE)||Phaser.Input.Keyboard.JustDown(k.UP)||Phaser.Input.Keyboard.JustDown(k.W);if(jump&&this.jumps<2){this.player.setVelocityY(this.jumps++===0?-840:-720);}if(k.S.isDown||k.DOWN.isDown){this.player.anims.stop();this.player.setTexture('duck');}else if(dx&&b.blocked.down)this.player.play('run',true);else{this.player.anims.stop();this.player.setTexture('idle');}this.hud.setText('Bosc dels Ecos · Nivell 1\nPoké Balls '+this.collected+'/'+level1.collectibles.length+' · '+Math.round(this.game.loop.actualFps)+' FPS');}
}