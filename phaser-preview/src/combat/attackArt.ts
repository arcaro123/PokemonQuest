import type Phaser from 'phaser';
export const attackFrames=['spark','bolt','needle','ring','ember','fire'] as const;
export function attackTexture(kind:string,elapsed:number){return kind+'-'+(Math.floor(Math.max(0,elapsed)/55)%4);}
export function createAttackArt(scene:Phaser.Scene){
 const g=scene.make.graphics({x:0,y:0},false);
 for(const kind of attackFrames)for(let f=0;f<4;f++){
 const key=kind+'-'+f;if(scene.textures.exists(key))continue;g.clear();
 if(kind==='spark'||kind==='bolt'){
 const w=kind==='bolt'?340:28,h=kind==='bolt'?54:18,step=kind==='bolt'?17:7;
 const points=[{x:1,y:h/2}];for(let x=step;x<w-2;x+=step)points.push({x,y:h/2+Math.sin((x/step+f)*2.1)*h*.29});points.push({x:w-2,y:h/2});
 g.lineStyle(kind==='bolt'?10:5,0xc79912,.65).strokePoints(points,false);
 g.lineStyle(kind==='bolt'?5:3,0xffe628).strokePoints(points,false);
 g.lineStyle(2,0xffffdc).strokePoints(points,false);g.generateTexture(key,w,h);
 }else if(kind==='needle'){
 g.fillStyle(0x367aa7).fillTriangle(0,7,30,1,30,13);g.fillStyle(0xbdeeff).fillTriangle(8,7,32,4,32,10);g.fillStyle(0xffffff).fillRect(20+f,6,9,2);g.generateTexture(key,34,14);
 }else if(kind==='ring'){
 g.lineStyle(5,0x347ca8,.6).strokeEllipse(17,36,26,64);g.lineStyle(3,0x78c8ff).strokeEllipse(17,36,20+f*2,60);g.lineStyle(1,0xe5faff).strokeEllipse(17,36,15+f*2,56);g.generateTexture(key,34,72);
 }else{
 const w=kind==='fire'?40:24,c=w/2;g.fillStyle(0xaa3324).fillPoints([{x:1,y:c},{x:c-3,y:3+f},{x:c+5,y:2},{x:w-2,y:c},{x:c+4,y:w-2},{x:c-4,y:w-4-f}],true);g.fillStyle(0xff781e).fillCircle(c+2,c,c-5);g.fillStyle(0xffd568).fillCircle(c+4,c-2,Math.max(3,c/2-f%2));g.fillStyle(0xfff0b5).fillCircle(c+5,c-3,3);g.generateTexture(key,w,w);
 }}
 g.destroy();
}
