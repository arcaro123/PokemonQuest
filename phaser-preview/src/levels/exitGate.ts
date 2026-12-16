import Phaser from 'phaser';
import type {Platform} from './level1';
const palettes=[[0x56402b,0xacc272,0x755132],[0x485c68,0x94dce1,0x4d7180],[0x39435d,0xaf9df6,0x60528d],[0x5b7488,0xcbe9ff,0x7291a5],[0x50342e,0xffa45b,0x7d4230],[0x3c394c,0xd7b16a,0x66566e]];
export class ExitGate {
 readonly bounds:Phaser.Geom.Rectangle;
 private root:Phaser.GameObjects.Container;
 private panels:Phaser.GameObjects.Rectangle[];
 private label:Phaser.GameObjects.Text;
 private visible=false;
 constructor(private scene:Phaser.Scene,rect:Platform,region:number){
 this.bounds=new Phaser.Geom.Rectangle(rect.x,rect.y,rect.width,rect.height);
 const [stone,trim,wood]=palettes[region]??palettes[0];
 this.root=scene.add.container(rect.x+24,rect.y+38).setDepth(3).setVisible(false);
 const arch=scene.add.graphics();arch.fillStyle(stone).fillRoundedRect(-30,-42,60,80,22);arch.lineStyle(3,trim).strokeRoundedRect(-27,-39,54,76,19);arch.fillStyle(0x101d2b).fillRoundedRect(-23,-34,46,72,17);
 const left=scene.add.rectangle(-12,3,23,68,wood);const right=scene.add.rectangle(12,3,23,68,wood);
 const details=scene.add.graphics();details.lineStyle(2,trim,.7).lineBetween(-12,-27,-12,32).lineBetween(12,-27,12,32);
 this.panels=[left,right];this.label=scene.add.text(0,-54,'SORTIDA',{fontSize:'14px',color:'#f4d28a',fontStyle:'bold'}).setOrigin(.5);
 this.root.add([arch,left,right,details,this.label]);details.setName('door-details');
 }
 reveal(){if(this.visible)return;this.visible=true;this.root.setVisible(true).setAlpha(0);this.scene.tweens.add({targets:this.root,alpha:1,duration:280});}
 enter(player:Phaser.GameObjects.Sprite,done:()=>void){this.label.setVisible(false);(this.root.getByName('door-details') as Phaser.GameObjects.Graphics|null)?.setVisible(false);for(const panel of this.panels)this.scene.tweens.add({targets:panel,scaleX:0,duration:650,ease:'Sine.easeInOut'});this.scene.tweens.add({targets:player,x:this.bounds.centerX,y:this.bounds.bottom-20,alpha:0,scaleX:player.scaleX*.45,scaleY:player.scaleY*.45,duration:650,ease:'Sine.easeInOut',onComplete:done});}
}
