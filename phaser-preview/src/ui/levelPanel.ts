import type Phaser from 'phaser';

interface Panel {
  title: string;
  summary: string;
  primary: string;
  proceed: () => void;
  secondary?: string;
  alternate?: () => void;
  escape?: () => void;
  footnote: string;
}

/** One input latch for both buttons and keyboard, including held Enter. */
export function levelPanel(scene: Phaser.Scene, options: Panel) {
  const root = scene.add.container(512, 360).setDepth(100);
  const shade = scene.add.rectangle(0, 0, 1024, 720, 0x0d1523, 0.78).setInteractive();
  const panel = scene.add.rectangle(0, 0, 550, 340, 0x192333).setStrokeStyle(2, 0xbca16b);
  const text = (y: number, value: string, size: number, color: string, bold = false) =>
    scene.add
      .text(0, y, value, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: size + 'px',
        align: 'center',
        color,
        fontStyle: bold ? 'bold' : 'normal',
        lineSpacing: 5,
      })
      .setOrigin(0.5);
  root.add([
    shade,
    panel,
    text(-128, options.title, 30, '#f4d28a', true),
    text(-62, options.summary, 19, '#e0e5ef'),
  ]);
  let locked = false;
  const once = (action: () => void) => {
    if (locked) return;
    locked = true;
    action();
  };
  const button = (y: number, label: string, primary: boolean, run: () => void) => {
    const fill = primary ? 0x354f60 : 0x263344;
    const bg = scene.add
      .rectangle(0, y, 350, 48, fill)
      .setStrokeStyle(1, primary ? 0xefd59a : 0x687586)
      .setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(0x456479));
    bg.on('pointerout', () => bg.setFillStyle(fill));
    bg.on('pointerdown', () => once(run));
    root.add([bg, text(y, label, 18, '#fff4db', true)]);
  };
  button(options.alternate ? 19 : 44, options.primary + '  ·  Enter', true, options.proceed);
  if (options.secondary && options.alternate)
    button(80, options.secondary + '  ·  B', false, options.alternate);
  root.add(text(134, options.footnote, 15, '#b7c8dc'));
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 230 });
  const choose = (event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'Enter' || event.code === 'NumpadEnter') once(options.proceed);
    if (event.code === 'KeyB' && options.alternate) once(options.alternate);
    if (event.code === 'Escape' && options.escape) once(options.escape);
  };
  scene.input.keyboard!.on('keydown', choose);
  scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown', choose));
}
