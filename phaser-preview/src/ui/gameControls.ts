import type Phaser from 'phaser';
import { sanctuaryURL } from '../levels/routing';
import { characters, selectCharacter } from '../player/characters';

function practicePicker() {
  const choice = document.querySelector<HTMLSelectElement>('#character')!;
  const url = new URL(location.href);
  const campaign = url.searchParams.get('campaign') === '1';
  choice.parentElement!.hidden = campaign;
  if (campaign) return;
  choice.replaceChildren(...Object.keys(characters).map((name) => new Option(name, name)));
  choice.value = selectCharacter(url.searchParams.get('character')).name;
  choice.onchange = () => {
    url.searchParams.set('character', choice.value);
    location.assign(url.href);
  };
}

export function gameControls(
  scene: Phaser.Scene,
  canPause: () => boolean,
  onPause: () => void,
  isMuted: () => boolean,
  toggleMute: () => void,
) {
  const nav = document.createElement('nav');
  nav.className = 'nav';
  nav.setAttribute('aria-label', 'Controls de la partida');
  const button = (name: string, run: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.onclick = () => {
      b.blur();
      run();
    };
    nav.append(b);
    return b;
  };
  const shade = scene.add
    .container(512, 360, [
      scene.add.rectangle(0, 0, 1024, 720, 0x0b1321, 0.78),
      scene.add
        .text(0, -32, 'PAUSA', { fontSize: '42px', fontStyle: 'bold', color: '#f4d28a' })
        .setOrigin(0.5),
      scene.add
        .text(0, 28, 'Prem P o Esc per continuar', { fontSize: '20px', color: '#f5eddb' })
        .setOrigin(0.5),
    ])
    .setDepth(110)
    .setVisible(false);
  let paused = false;
  function setPaused(next: boolean) {
    if (paused === next || !canPause()) return;
    paused = next;
    pause.textContent = paused ? 'Reprèn' : 'Pausa';
    pause.setAttribute('aria-pressed', String(paused));
    shade.setVisible(paused);
    scene.input.keyboard?.resetKeys();
    onPause();
    if (paused) {
      scene.sound.pauseAll();
      scene.sys.pause();
    } else {
      scene.sys.resume();
      scene.sound.resumeAll();
    }
  }
  button('Santuari', () => location.assign(sanctuaryURL(location.href)));
  const pause = button('Pausa', () => setPaused(!paused));
  const mute = button('', () => {
    toggleMute();
    syncSound();
  });
  function syncSound() {
    mute.textContent = isMuted() ? 'Activa el so' : 'Silencia';
    mute.setAttribute('aria-pressed', String(isMuted()));
  }
  syncSound();
  practicePicker();
  document.body.append(nav);
  const key = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Escape' || e.code === 'KeyP') setPaused(!paused);
    if (e.code === 'KeyN') mute.click();
  };
  const hidden = () => {
    if (document.hidden) setPaused(true);
  };
  const resume = () => setPaused(false);
  window.addEventListener('keydown', key);
  document.addEventListener('visibilitychange', hidden);
  scene.game.canvas.addEventListener('click', resume);
  scene.events.once('shutdown', () => {
    window.removeEventListener('keydown', key);
    document.removeEventListener('visibilitychange', hidden);
    scene.game.canvas.removeEventListener('click', resume);
    nav.remove();
  });
  return {
    disablePause() {
      pause.disabled = true;
    },
    enablePause() {
      pause.disabled = false;
    },
    get paused() {
      return paused;
    },
  };
}
