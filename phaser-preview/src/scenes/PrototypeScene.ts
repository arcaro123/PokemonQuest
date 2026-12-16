import Phaser from 'phaser';
import {ArenaPlatforms} from '../bosses/ArenaPlatforms';
import {Giratina} from '../bosses/Giratina';
import {readSave,writeSave,rank,reward,awardMedal,specialId} from '../save/profile';
import {arena} from '../bosses/model';
import {nextLevel,levelURL,LevelTransition} from '../levels/progression';
import {legacy} from '../core/config';
import {regionalPlatforms,collectibles,exitFor} from '../levels/regional';
import {biomeFor} from '../biomes/regions';
import {ExitGate} from '../levels/exitGate';
import {drawTerrain,drawStructure,drawDecoration,supportFor} from '../biomes/terrain';
import {drawCloudPlatform,cloudPlatform} from '../biomes/clouds';
import {SkyHazards} from '../levels/skyHazards';
import {FrameMetrics} from '../core/metrics';
import {selectCharacter} from '../player/characters';
import {advanceEnemy,initialMotion,respawnDelay,type EnemyMotion} from '../enemies/motion';
import type {Platform} from '../levels/level1';
import {enemySpawns,difficultyFor,type EnemySpawn,type Difficulty} from '../enemies/roster';
import {createAttackArt,attackTexture} from '../combat/attackArt';
import {CombatEffects} from '../combat/effects';
import {basic,special,attackOrigin,inSplash,type Attack} from '../combat/attacks';
export class PrototypeScene extends Phaser.Scene {
 private sky!:SkyHazards;
 private skyGraphics!:Phaser.GameObjects.Graphics;
 private level=1;
 private boss?:Giratina;
 private arenaPlatforms?:ArenaPlatforms;
 private enemyPlatforms:Platform[]=[];
 private difficulty:Difficulty='normal';
 private character=selectCharacter(new URLSearchParams(location.search).get('character'));
 private variant=1;
 private totalBalls=8;
 private player!:Phaser.Physics.Arcade.Sprite;
 private keys!:Record<string,Phaser.Input.Keyboard.Key>;
 private floor!:Phaser.Physics.Arcade.StaticGroup;
 private balls!:Phaser.Physics.Arcade.StaticGroup;
 private hud!:Phaser.GameObjects.Text;
 private metrics=new FrameMetrics();
 private jumps=0;
 private jumpUntil=0;
 private lastGrounded=-1000;
 private jumpConsumedAt=-1000;
 private collected=0;
 private lastFrame=0;
 private startedAt=0;
 private sceneTimeStart=0;
 private completed=false;
 private campaign=new URLSearchParams(location.search).get('campaign')==='1';
 private profile=readSave();
 private respawnShield=0;
 private lives=0;
 private gameOver=false;
 private stompAt=0;
 private hudAt=0;
 private hudValue='';
 private dropUntil=0;
 private up(id:string){return this.campaign?rank(this.profile,this.character.name,id):0;}
 private persist(){if(this.campaign&&!writeSave(this.profile))document.querySelector('#status')!.textContent='No s’ha pogut desar la partida.';}
 private hurt(){if(this.completed||this.entering||this.gameOver||this.time.now<this.respawnShield)return;this.respawnShield=this.time.now+1600;if(this.campaign&&this.profile.run){this.profile.run.deaths++;this.persist();}if(this.campaign&&this.lives===0){this.endRun();return;}this.lives=Math.max(0,this.lives-1);this.player.setPosition(120,630).setVelocity(0);this.jumps=0;this.jumpUntil=0;this.tweens.add({targets:this.player,alpha:.35,yoyo:true,repeat:3,duration:160,onComplete:()=>this.player.setAlpha(1)});}
 private transition=new LevelTransition();
 private completionPanel?:Phaser.GameObjects.Container;
 private enemies: {sprite:Phaser.Physics.Arcade.Image;spawn:EnemySpawn;hp:number;motion:EnemyMotion;respawnAt:number}[]=[];
 private exit!:ExitGate;
 private entering=false;
 private shots!:Phaser.Physics.Arcade.Group;
 private nextAttack=0;
 private nextSpecial=0;
 private specialLevel=1;
 private attackCount=0;
 private lastAttackKind='';
 private effects!:CombatEffects;
 private nextTrail=0;
 private activeShots=new Map<Phaser.Physics.Arcade.Image,{spec:Attack;until:number;born:number;dir:number;hit:Set<Phaser.Physics.Arcade.Image>}>();
 private facing=1;
 private endRun(){this.gameOver=true;this.physics.pause();this.player.setVelocity(0);this.sound.stopAll();this.sound.play('death',{volume:.5});const shade=this.add.rectangle(512,360,1024,720,0x101827,.85).setDepth(90).setInteractive();const title=this.add.text(512,240,'HAS CAIGUT',{fontSize:'38px',fontStyle:'bold',color:'#f0b18f'}).setOrigin(.5).setDepth(91);const info=this.add.text(512,302,'Nivell '+this.level+' · Punts conservats',{fontSize:'20px',color:'#e4e6ed'}).setOrigin(.5).setDepth(91);const retry=()=>{if(!this.gameOver)return;this.gameOver=false;location.assign(levelURL(location.href,this.level,(this.variant+1)%3));};const menu=()=>{if(!this.gameOver)return;this.gameOver=false;const u=new URL(location.href);u.searchParams.set('menu','1');location.assign(u.href);};const button=(y:number,label:string,fn:()=>void)=>{const a=this.add.rectangle(512,y,330,50,0x344c60).setStrokeStyle(1,0xe3c180).setDepth(91).setInteractive({useHandCursor:true});a.on('pointerdown',fn);this.add.text(512,y,label,{fontSize:'20px',color:'#fff1d2'}).setOrigin(.5).setDepth(92);};button(380,'Tornar a intentar · Enter',retry);button(445,'Santuari',menu);this.input.keyboard!.once('keydown-ENTER',retry);this.events.once('shutdown',()=>this.input.keyboard?.off('keydown-ENTER',retry));void shade;void title;void info;}
 private normalizePlayerBody(){const body=this.player.body as Phaser.Physics.Arcade.Body;this.player.setDisplaySize(this.character.size,this.character.size);body.updateBounds();body.setSize((this.character.size*.75-4*this.up('cos_agil'))/Math.abs(this.player.scaleX),(this.character.size*.75-4*this.up('cos_agil'))/Math.abs(this.player.scaleY),true);}

 private navigate(level:number,variant:number){if(!this.transition.claim(this.completed))return;this.input.enabled=false;this.cameras.main.fadeOut(220,15,20,30);this.time.delayedCall(240,()=>location.assign(levelURL(location.href,level,variant)));}
 private finishLevel(){
 if(this.completed)return;this.completed=true;this.entering=false;if(this.campaign&&this.profile.run){if(this.level===11)awardMedal(this.profile,this.difficulty);else this.profile.run.level=this.level+1;this.persist();}this.player.setVelocity(0);this.physics.pause();this.sound.stopAll();this.sound.play('victory');
 const next=nextLevel(this.level),win=next===null;
 this.hud.setText(win?'Giratina derrotat!':'Nivell '+this.level+' completat');
 const root=this.add.container(512,360).setDepth(100);this.completionPanel=root;
 const shade=this.add.rectangle(0,0,1024,720,0x0d1523,.78).setInteractive();
 const panel=this.add.rectangle(0,0,510,318,0x192333).setStrokeStyle(2,0xbca16b);
 const title=this.add.text(0,-118,win?'VICTÒRIA FINAL':'NIVELL COMPLETAT',{fontSize:'32px',fontStyle:'bold',color:'#f4d28a'}).setOrigin(.5);
 const subtitle=this.add.text(0,-60,win?'Has derrotat Giratina!':'Has recollit totes les Poké Balls.\nNivell '+this.level+' de 11',{fontSize:'19px',align:'center',color:'#e0e5ef'}).setOrigin(.5);
 const button=(y:number,label:string,primary:boolean,run:()=>void)=>{const bg=this.add.rectangle(0,y,340,50,primary?0x354f60:0x263344).setStrokeStyle(1,primary?0xefd59a:0x687586).setInteractive({useHandCursor:true});const text=this.add.text(0,y,label,{fontSize:'19px',color:'#fff4db',fontStyle:'bold'}).setOrigin(.5);bg.on('pointerover',()=>bg.setFillStyle(0x456479));bg.on('pointerout',()=>bg.setFillStyle(primary?0x354f60:0x263344));bg.on('pointerdown',run);return [bg,text];};
 const primary=()=>{if(win&&this.campaign){const u=new URL(location.href);u.searchParams.set('menu','1');location.assign(u.href);}else this.navigate(next??1,(this.variant+1)%3);};
 root.add([shade,panel,title,subtitle,...button(15,win?'Tornar al santuari':'Següent nivell  ·  Enter',true,primary),...button(77,'Tornar a jugar',false,()=>this.navigate(this.level,(this.variant+1)%3))]);
 const hint=this.add.text(0,131,win?'Aventura completada':'El següent nivell es carrega en continuar.',{fontSize:'14px',color:'#a9b5c5'}).setOrigin(.5);root.add(hint);root.setAlpha(0);this.tweens.add({targets:root,alpha:1,duration:280});
 this.input.keyboard!.once('keydown-ENTER',primary);this.events.once('shutdown',()=>this.input.keyboard?.off('keydown-ENTER',primary));
 }
 constructor(){super('prototype');}
 preload(){const query=new URLSearchParams(location.search);this.level=Math.max(1,Math.min(11,Math.trunc(Number(query.get('level'))||1)));const biome=biomeFor(this.level);if(this.level===11)Giratina.preload(this);for(const [key,path] of Object.entries({background:biome.background,ground:biome.ground,ledge:biome.ledge,idle:'assets/'+this.character.idle,run1:'assets/'+this.character.run[0],run2:'assets/'+this.character.run[1],duck:'assets/'+(this.character.duck??this.character.idle),ball:'assets/pokeball.png',enemy:'assets/volador1.png',patrol:'assets/volador2.png',chaser:'assets/volador.png',groundEnemy:'assets/terra.png',groundRun1:'assets/terra_corre1.png',groundRun2:'assets/terra_corre2.png',groundRun3:'assets/terra_corre3.png',groundRun4:'assets/terra_corre4.png',decor:biome.decor,door:'biomes/placa_activa.png'}))this.load.image(key,legacy(path));this.load.audio('pickup',legacy('assets/recollir_pokeball.ogg'));this.load.audio('music',legacy('assets/musica2.ogg'));this.load.audio('victory',legacy('assets/victoria_nivell.ogg'));this.load.audio('death',legacy('assets/musica_mort.ogg'));this.load.audio('bossMusic',legacy('assets/lluita.ogg'));}
 create(){const query=new URLSearchParams(location.search);this.level=Math.max(1,Math.min(11,Math.trunc(Number(query.get('level'))||1)));this.variant=Math.max(0,Math.min(2,Math.trunc(Number(query.get('variant')??1)||0)));const platforms=this.level===11?arena():regionalPlatforms(this.level,this.variant);const difficulty=difficultyFor(query.get('difficulty'));this.difficulty=difficulty;this.enemyPlatforms=platforms;if(this.campaign){if(!this.profile.run)this.profile.run={level:this.level,deaths:0,difficulty,character:this.character.name};this.profile.run.level=this.level;this.profile.run.character=this.character.name;this.profile.run.difficulty=difficulty;this.lives=this.up('vida_extra');this.persist();}this.sound.mute=this.profile.muted;const spawns=this.level===11?[]:enemySpawns(this.level,platforms,difficulty);const balls=this.level===11?[]:collectibles(platforms,spawns.map(e=>({x:e.x-e.width/2,y:e.y-e.height/2,width:e.width,height:e.height})),()=>.5);this.totalBalls=balls.length;this.specialLevel=this.campaign?this.up(specialId[this.character.name]):Math.max(0,Math.min(3,Math.trunc(Number(query.get('specialLevel')??1)||0)));this.sky=new SkyHazards(this.level,platforms);const exit=exitFor(platforms,120)!;this.add.image(512,360,'background').setDisplaySize(1024,720);this.floor=this.physics.add.staticGroup();if(this.level===11)this.arenaPlatforms=new ArenaPlatforms(this,this.difficulty);const support=supportFor(platforms);if(this.level>=3&&this.level!==11&&support)drawStructure(this,support,biomeFor(this.level).region,this.level);for(const p of platforms){const terrainArt=this.level===11?drawTerrain(this,p,5,11):undefined;if(this.level!==11){if(cloudPlatform(this.level,p,platforms))drawCloudPlatform(this,p,biomeFor(this.level).region);else drawTerrain(this,p,biomeFor(this.level).region,this.level);}const body=this.floor.create(p.x+p.width/2,p.y+p.height/2,'ground') as Phaser.Physics.Arcade.Image;body.setDisplaySize(p.width,p.height).refreshBody().setVisible(false);const b=body.body as Phaser.Physics.Arcade.StaticBody;b.checkCollision.down=false;b.checkCollision.left=false;b.checkCollision.right=false;if(terrainArt&&p.y<670)this.arenaPlatforms?.add(p,body,terrainArt);}
 this.player=this.physics.add.sprite(120,630,'idle').setDisplaySize(this.character.size,this.character.size).setCollideWorldBounds(true);this.normalizePlayerBody();this.physics.add.collider(this.player,this.floor,undefined,(_p,_floor)=>this.player.body!.velocity.y>=0&&(this.player.body as Phaser.Physics.Arcade.Body).prev.y+this.player.body!.height<=(_floor as Phaser.GameObjects.Image).getBounds().top+8&&(this.time.now>=this.dropUntil||(_floor as Phaser.GameObjects.Image).y>=670),this);
 for(const event of [Phaser.Animations.Events.ANIMATION_START,Phaser.Animations.Events.ANIMATION_UPDATE,Phaser.Animations.Events.ANIMATION_REPEAT])this.player.on(event,()=>this.normalizePlayerBody());this.anims.create({key:'run',frames:[{key:'run1'},{key:'run2'}],frameRate:11,repeat:-1});this.keys=this.input.keyboard!.addKeys('LEFT,RIGHT,A,D,SPACE,UP,W,S,DOWN,X,J,C,K,F9') as Record<string,Phaser.Input.Keyboard.Key>;
 const queueJump=(event:KeyboardEvent)=>{if(!event.repeat){if(this.keys?.S?.isDown||this.keys?.DOWN?.isDown){this.dropUntil=this.time.now+240;this.player.setVelocityY(160);this.jumpUntil=0;}else this.jumpUntil=this.time.now+120;}};
 for(const key of ['SPACE','UP','W'])this.input.keyboard!.on('keydown-'+key,queueJump);
 this.events.once('shutdown',()=>{for(const key of ['SPACE','UP','W'])this.input.keyboard?.off('keydown-'+key,queueJump);});
 const ballArt=this.make.graphics({x:0,y:0},false);
 ballArt.fillStyle(0x171b26).fillCircle(20,20,19);
 ballArt.fillStyle(0xf4f0e5).fillCircle(20,20,16);
 ballArt.fillStyle(0xd83337).slice(20,20,16,Math.PI,Math.PI*2,false).fillPath();
 ballArt.fillStyle(0x262a34).fillRect(4,18,32,4);
 ballArt.fillCircle(20,20,7);ballArt.fillStyle(0xffffff).fillCircle(20,20,4);
 ballArt.fillStyle(0xffb5a4).fillRect(10,9,7,3);ballArt.generateTexture('collectible-ball',40,40);ballArt.destroy();
 this.balls=this.physics.add.staticGroup();for(const p of balls){const b=this.balls.create(p.x,p.y,'collectible-ball') as Phaser.Physics.Arcade.Image;b.setDisplaySize(40,40).refreshBody().setDepth(4);const rim=this.add.circle(p.x,p.y,21,0x101b28,0).setStrokeStyle(1,0xf5df9e,.65).setDepth(3);b.setData('rim',rim);}
 this.hud=this.add.text(16,16,'',{fontSize:'22px',color:'#ffffff',backgroundColor:'#172235',padding:{x:12,y:8}}).setDepth(20);
 this.physics.add.overlap(this.player,this.balls,(_p,b)=>{const ball=b as Phaser.Physics.Arcade.Image;ball.getData('rim')?.destroy();ball.disableBody(true,true);this.collected++;if(this.campaign){reward(this.profile,this.level,this.character.name);this.persist();}this.sound.play('pickup');});
 for(const [i,p] of platforms.entries()){if(this.level===11&&p.y<670)continue;for(const [j,ratio] of (p.width>300?[.16,.47,.79]:[.22,.78]).entries()){const x=p.x+p.width*ratio;const size=[24,30,36][(i+j)%3];if(balls.every(b=>Math.abs(b.x-x)>44||Math.abs(b.y-p.y)>65)&&Math.abs(exit.x+24-x)>40)drawDecoration(this,x,p.y,biomeFor(this.level).region,size,(i+j)%3);}}if(this.level!==11)this.exit=new ExitGate(this,exit,biomeFor(this.level).region);else this.boss=new Giratina(this,this.difficulty);
 this.effects=new CombatEffects(this);this.skyGraphics=this.add.graphics().setDepth(5);this.shots=this.physics.add.group({allowGravity:false,maxSize:24});
 createAttackArt(this);
 for(const spawn of spawns){const key=spawn.kind==='ground_chaser'?'groundEnemy':spawn.kind==='sine'?'enemy':spawn.kind;const sprite=this.physics.add.image(spawn.x,spawn.y,key).setDisplaySize(spawn.width,spawn.height).setDepth(2);sprite.body!.setAllowGravity(false);sprite.body!.setImmovable(true);this.enemies.push({sprite,spawn,hp:spawn.hp,motion:initialMotion(spawn),respawnAt:0});}
 this.physics.add.overlap(this.player,this.enemies.map(e=>e.sprite),(_player,target)=>{if(this.completed||this.entering||this.gameOver)return;const e=this.enemies.find(a=>a.sprite===target),pb=this.player.body as Phaser.Physics.Arcade.Body;if(e&&pb.velocity.y>100&&pb.prev.y+pb.height<=e.sprite.getBounds().top+12){e.hp--;this.player.setVelocityY(-560);this.jumps=1;this.effects.burst(e.sprite.x,e.sprite.y,0xffd989,8);if(e.hp<=0){e.sprite.disableBody(true,true);if(e.spawn.kind==='sine')e.respawnAt=this.time.now+respawnDelay(this.level);}}else this.hurt();});
 this.physics.add.overlap(this.shots,this.enemies.map(e=>e.sprite),(shot,target)=>{const a=shot as Phaser.Physics.Arcade.Image;const enemy=this.enemies.find(e=>e.sprite===target);const state=this.activeShots.get(a);if(enemy&&enemy.sprite.active&&state&&!state.hit.has(enemy.sprite)){state.hit.add(enemy.sprite);const damage=(e:typeof enemy)=>{e.hp-=state.spec.damage;this.effects.burst(e.sprite.x,e.sprite.y,state.spec.color,8,180,300,4,100);if(e.hp<=0){this.effects.burst(e.sprite.x,e.sprite.y,0xffefd5,12,240,380,4,160);e.sprite.disableBody(true,true);if(e.spawn.kind==='sine')e.respawnAt=this.time.now+respawnDelay(this.level);}};damage(enemy);if(state.spec.splash>0){for(const other of this.enemies){if(other!==enemy&&other.sprite.active&&!state.hit.has(other.sprite)&&inSplash(enemy.sprite.x,enemy.sprite.y,other.sprite.x,other.sprite.y,state.spec.splash)){state.hit.add(other.sprite);damage(other);}}this.effects.burst(enemy.sprite.x,enemy.sprite.y,state.spec.color,24,280,450,5,50);const ring=this.add.circle(enemy.sprite.x,enemy.sprite.y,4,state.spec.color,0).setStrokeStyle(3,state.spec.color).setDepth(6);this.tweens.add({targets:ring,scale:state.spec.splash/4,alpha:0,duration:380,onComplete:()=>ring.destroy()});}if(!state.spec.pierce){a.disableBody(true,true);this.activeShots.delete(a);}}});
 const startMusic=()=>{const track=this.boss?'bossMusic':'music';if(!this.sound.get(track))this.sound.play(track,{loop:true,volume:this.boss ? .5 : .6});};this.input.keyboard!.once('keydown',startMusic);this.input.once('pointerdown',startMusic);this.events.once('shutdown',()=>{this.input.keyboard?.off('keydown',startMusic);this.input.off('pointerdown',startMusic);});
 const report=()=>({...this.metrics.report(),durationMs:performance.now()-this.startedAt,loadMs:this.startedAt,heapBytes:(performance as Performance & {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??null});
 const publishReport=()=>{const result=report();console.info('POKEQUEST_BENCHMARK',JSON.stringify(result));document.querySelector('#status')!.textContent=JSON.stringify(result);};
 this.input.keyboard!.on('keydown-F9',publishReport);
 Object.assign(window,{__pq:{ready:true,resetMetrics:()=>{this.metrics.begin();this.lastFrame=0;},snapshot:()=>({bodyWidth:this.player.body!.width,bodyHeight:this.player.body!.height,displayWidth:this.player.displayWidth,displayHeight:this.player.displayHeight,character:this.character.name,points:this.profile.points,deaths:this.profile.run?.deaths??0,lives:this.lives,boss:this.boss?{hp:this.boss.health.hp,max:this.boss.health.max,phase:this.boss.health.phase,...this.boss.attackState,arenaStage:this.arenaPlatforms?.stage}:null,enemies:this.enemies.map(e=>({kind:e.spawn.kind,alert:e.motion.alert,dir:e.motion.dir,respawnAt:e.respawnAt,texture:e.sprite.texture.key,hp:e.hp,x:e.sprite.x,y:e.sprite.y,active:e.sprite.active})),attackCount:this.attackCount,lastAttackKind:this.lastAttackKind,specialLevel:this.specialLevel,particleCount:this.effects.count,activeAttackFrames:[...this.activeShots.keys()].map(a=>a.texture.key),x:this.player.x,y:this.player.y,collected:this.collected,complete:this.completed,gameOver:this.gameOver,nextLevel:this.completed?nextLevel(this.level):null,level:this.level,variant:this.variant,totalBalls:this.totalBalls,platformCount:platforms.length,biome:biomeFor(this.level).name,vy:this.player.body!.velocity.y,grounded:this.player.body!.blocked.down}),report}});
 this.events.once('shutdown',()=>this.input.keyboard?.off('keydown-F9',publishReport));
 this.startedAt=performance.now();this.sceneTimeStart=this.time.now;this.lastFrame=0;this.metrics.begin();this.events.on('shutdown',()=>{this.sound.stopAll();console.info(this.metrics.report());});}
 update(_time:number,delta:number){const now=performance.now();if(this.lastFrame)this.metrics.add(now-this.lastFrame);this.lastFrame=now;

 this.effects.update(delta);if(this.completed||this.entering||this.gameOver)return;
 const hit=this.boss?false:this.sky.update(_time-this.sceneTimeStart,delta,this.player.getBounds());this.skyGraphics.clear();for(const h of this.sky.items){if(h.y<0){if(Math.floor(_time/140)%2)this.skyGraphics.fillStyle(0xf7c45b).fillTriangle(h.x-12,112,h.x+12,112,h.x,130);}else{this.skyGraphics.fillStyle(0x968272).fillPoints([{x:h.x-12,y:h.y+9},{x:h.x-4,y:h.y},{x:h.x+10,y:h.y+5},{x:h.x+12,y:h.y+21},{x:h.x,y:h.y+28},{x:h.x-11,y:h.y+20}],true);this.skyGraphics.lineStyle(3,0xeec88b).lineBetween(h.x-4,h.y+2,h.x+8,h.y+7);}}if(hit){this.hurt();}
 if(this.player.y>=700){this.hurt();if(!this.gameOver&&this.player.y>=700)this.player.setPosition(120,630).setVelocity(0);}if(this.gameOver)return;
 for(const e of this.enemies){const q=e.spawn;if(!e.sprite.active){if(e.respawnAt>0&&_time>=e.respawnAt){const dir=e.motion.dir,x=dir>0?-q.width/2:1024+q.width/2;e.motion={x,y:q.y,dir,alert:false,entering:true};e.hp=q.hp;e.respawnAt=0;e.sprite.enableBody(true,x,q.y,true,true);for(const state of this.activeShots.values())state.hit.delete(e.sprite);}else continue;}
 const wasAlert=e.motion.alert;e.motion=advanceEnemy(q,e.motion,this.player,this.enemyPlatforms,this.level,this.difficulty,_time,delta*(1-.12*this.up('enemics_lents')));if(e.motion.alert&&!wasAlert){const mark=this.add.text(e.motion.x,e.motion.y-q.height/2-14,'!',{fontSize:'24px',fontStyle:'bold',color:'#ff6a59',stroke:'#18202d',strokeThickness:4}).setOrigin(.5).setDepth(8);this.tweens.add({targets:mark,y:mark.y-20,alpha:0,duration:550,onComplete:()=>mark.destroy()});}e.sprite.setPosition(e.motion.x,e.motion.y);if(q.kind==='ground_chaser'){const key='groundRun'+(1+Math.floor(_time/120)%4);if(e.sprite.texture.key!==key){e.sprite.setTexture(key).setDisplaySize(q.width,q.height);const body=e.sprite.body as Phaser.Physics.Arcade.Body;body.updateBounds();body.setSize(q.width/Math.abs(e.sprite.scaleX),q.height/Math.abs(e.sprite.scaleY),true);}}
 e.sprite.setFlipX(q.kind==='ground_chaser'?e.motion.dir>0:e.motion.dir<0);e.sprite.body!.updateFromGameObject();}
 const k=this.keys,b=this.player.body!;const dx=Number(k.RIGHT.isDown||k.D.isDown)-Number(k.LEFT.isDown||k.A.isDown);this.player.setVelocityX(dx*(360+60*this.up('velocitat')));if(b.velocity.y>0&&this.up('planeig')>0)this.player.setVelocityY(Math.min(b.velocity.y,520-120*this.up('planeig')));if(dx){this.facing=dx;this.player.setFlipX(dx<0);}if(b.blocked.down&&_time-this.jumpConsumedAt>80){this.jumps=0;this.lastGrounded=_time;}if(this.jumpUntil>=_time&&this.jumpUntil>0&&this.jumps<2+this.up('triple_salt')){if(this.jumps===0&&_time-this.lastGrounded>100)this.jumps=1;this.player.setVelocityY(this.jumps++===0?-840-60*this.up('salt_alt'):-720-60*this.up('doble_fort'));this.jumpUntil=0;this.jumpConsumedAt=_time;}if(k.S.isDown||k.DOWN.isDown){this.player.anims.stop();if(this.player.texture.key!=='duck'){this.player.setTexture('duck');this.normalizePlayerBody();}}else if(dx&&b.blocked.down){this.player.play('run',true);if(Math.abs(this.player.displayWidth-this.character.size)>.01||Math.abs(this.player.displayHeight-this.character.size)>.01)this.normalizePlayerBody();}else{this.player.anims.stop();if(this.player.texture.key!=='idle'){this.player.setTexture('idle');this.normalizePlayerBody();}}const trail=_time>=this.nextTrail;if(trail)this.nextTrail=_time+45;for(const [shot,state] of this.activeShots){if(trail){const x=state.spec.follow?shot.x+state.dir*state.spec.width*.48:shot.x-state.dir*state.spec.width*.35;this.effects.burst(x,shot.y,state.spec.color,2,65,180,3);}if(_time>=state.until||shot.x< -350||shot.x>1374){shot.disableBody(true,true);this.activeShots.delete(shot);}else {const texture=attackTexture(state.spec.kind,_time-state.born);if(shot.texture.key!==texture){shot.setTexture(texture).setDisplaySize(state.spec.width,state.spec.height);shot.body!.updateFromGameObject();}if(state.spec.follow){shot.setPosition(this.player.x+state.dir*(10+state.spec.width/2),this.player.y);shot.body!.updateFromGameObject();}}}
 const fire=(spec:Attack)=>{const dir=this.facing,{x}=attackOrigin(this.player.x,this.player.y,dir,spec);const shot=this.shots.get(x,this.player.y,attackTexture(spec.kind,0)) as Phaser.Physics.Arcade.Image|null;if(!shot)return;this.attackCount++;this.lastAttackKind=spec.kind;this.effects.burst(this.player.x+dir*20,this.player.y,spec.color,5,90,160,3);shot.enableBody(true,x,this.player.y,true,true).setTexture(attackTexture(spec.kind,0)).setDisplaySize(spec.width,spec.height).setFlipX(dir<0).setVelocityX(dir*spec.speed);shot.body!.updateFromGameObject();this.activeShots.set(shot,{spec,until:_time+spec.lifeMs,born:_time,dir,hit:new Set()});};
 // Benchmark fixture uses purchased level 1; full save/shop integration is separate.
 if((!this.campaign||this.specialLevel>0)&&_time>=this.nextAttack&&(Phaser.Input.Keyboard.JustDown(k.X)||Phaser.Input.Keyboard.JustDown(k.J))){const spec=basic(this.character.name);fire(spec);this.nextAttack=_time+spec.cooldown;}
 if(_time>=this.nextSpecial&&(Phaser.Input.Keyboard.JustDown(k.C)||Phaser.Input.Keyboard.JustDown(k.K))){const spec=special(this.character.name,this.specialLevel);if(spec){fire(spec);this.nextSpecial=_time+spec.cooldown;}}
 if(this.boss){const bossBounds=this.boss.sprite.getBounds(),pb=this.player.body as Phaser.Physics.Arcade.Body;if(pb.velocity.y>120&&pb.prev.y+pb.height<=bossBounds.top+12&&pb.y+pb.height>=bossBounds.top&&pb.x+pb.width>bossBounds.left+35&&pb.x<bossBounds.right-35&&_time>=this.stompAt){this.stompAt=_time+550;this.boss.hit(1+this.up('mal_boss'),_time);this.player.setVelocityY(-650-90*this.up('rebot'));this.respawnShield=_time+350;this.jumps=1;}this.arenaPlatforms?.update(this.boss.health.hp/this.boss.health.max,_time,this.boss.health.deadAt!==null,this.player);this.boss.update(_time,delta,this.player,()=>{this.hurt();},()=>this.finishLevel());for(const [shot,state] of this.activeShots){if(this.boss.hitMinion(shot.getBounds())){if(!state.spec.pierce){shot.disableBody(true,true);this.activeShots.delete(shot);continue;}}if(!state.hit.has(this.boss.sprite as unknown as Phaser.Physics.Arcade.Image)&&Phaser.Geom.Intersects.RectangleToRectangle(shot.getBounds(),this.boss.sprite.getBounds())){state.hit.add(this.boss.sprite as unknown as Phaser.Physics.Arcade.Image);this.boss.hit(state.spec.damage+this.up('mal_boss'),_time);if(!state.spec.follow){shot.disableBody(true,true);this.activeShots.delete(shot);}}}if(this.completed)return;}
 if(!this.boss&&this.collected===this.totalBalls){this.exit.reveal();if(Phaser.Geom.Intersects.RectangleToRectangle(this.player.getBounds(),this.exit.bounds)){this.entering=true;this.player.setVelocity(0);(this.player.body as Phaser.Physics.Arcade.Body).enable=false;this.exit.enter(this.player,()=>this.finishLevel());return;}}
 if(this.up('imant')>0){for(const ball of this.balls.getChildren() as Phaser.Physics.Arcade.Image[]){if(ball.active&&Math.hypot(ball.x-this.player.x,ball.y-this.player.y)<40+20*this.up('imant')){ball.getData('rim')?.destroy();ball.disableBody(true,true);this.collected++;reward(this.profile,this.level,this.character.name);this.persist();this.sound.play('pickup');}}}
 if(_time>=this.hudAt){this.hudAt=_time+150;const hud=this.character.name+' · '+biomeFor(this.level).name+' · Nivell '+this.level+'\nPoké Balls '+this.collected+'/'+this.totalBalls+' · '+Math.round(this.game.loop.actualFps)+' FPS'+(this.campaign?'\nPunts '+this.profile.points+' · Vides extra '+this.lives:'');if(hud!==this.hudValue){this.hudValue=hud;this.hud.setText(hud);}}}
}