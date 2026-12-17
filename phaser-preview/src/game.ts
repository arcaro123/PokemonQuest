import Phaser from 'phaser';
import { WIDTH, HEIGHT, FPS } from './core/config';
import type { Save } from './save/profile';
import { PrototypeScene } from './scenes/PrototypeScene';

export function startGame(profile: Save, target: URL) {
  const webgl = target.searchParams.get('renderer') === 'webgl';
  new Phaser.Game({
    type: webgl ? Phaser.WEBGL : Phaser.CANVAS,
    parent: 'game',
    width: WIDTH,
    height: HEIGHT,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#121923',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 2160 }, fps: FPS, fixedStep: true } },
    scene: [new PrototypeScene(profile)],
  });
}
