import Phaser from 'phaser';
import {WIDTH,HEIGHT,FPS,mobile} from './core/config';
import {PrototypeScene} from './scenes/PrototypeScene';
if(mobile()){document.querySelector('#status')!.textContent='Aquest joc està dissenyat per a ordinador amb teclat.';}else{new Phaser.Game({type:Phaser.WEBGL,parent:'game',width:WIDTH,height:HEIGHT,pixelArt:true,roundPixels:true,backgroundColor:'#121923',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:'arcade',arcade:{gravity:{x:0,y:2160},fps:FPS,fixedStep:true}},scene:[PrototypeScene]});}