import {characters} from '../player/characters';
import type {CharacterName} from '../combat/attacks';
import type {Difficulty} from '../enemies/roster';
import {legacy, mobile} from '../core/config';
import {FINAL_LEVEL} from '../levels/progression';
import {gameURL} from '../levels/routing';
import {biomeFor} from '../biomes/regions';
import {readSave, writeSave, upgrades, purchase, rank, bestTime, type Save} from '../save/profile';

const difficulties = {facil: 'Fàcil', normal: 'Normal', dificil: 'Difícil'};
const modes = Object.keys(difficulties) as Difficulty[];

function formatTime(seconds?: number) {
  if (seconds === undefined) return '—';
  const ticks = Math.round(seconds * 100);
  const twoDigits = (n: number) => String(n).padStart(2, '0');
  return Math.floor(ticks / 6000) + ':' + twoDigits(Math.floor(ticks / 100) % 60) + ',' + twoDigits(ticks % 100);
}

function showRecords(root: HTMLElement, save: Save) {
  const medals = root.querySelector('#medal-list')!;
  const records = root.querySelector('#records')!;
  let total = 0;
  const row = (table: Element, label: string, values: string[]) => {
    const tr = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    tr.append(heading);
    for (const cell of values) tr.insertCell().textContent = cell;
    table.append(tr);
  };
  for (const mode of modes) {
    const medal = save.medals[mode];
    total += Number(medal.completed) + Number(medal.noDeaths);
    row(medals, difficulties[mode], [medal.completed, medal.noDeaths].map(won => won ? 'Guanyada' : 'Pendent'));
  }
  root.querySelector('#medal-count')!.textContent = total + '/' + (modes.length * 2);
  for (let level = 1; level <= FINAL_LEVEL; level++) {
    row(records, level === FINAL_LEVEL ? 'Final' : String(level), modes.map(d => formatTime(bestTime(save, level, d))));
  }
}

export function showMenu(save = readSave()) {
  let selected = save.run?.character ?? 'Pikachu';
  const needsKeyboard = mobile();
  const root = document.querySelector<HTMLElement>('#game')!;
  root.classList.add('menu');
  root.replaceChildren(document.querySelector<HTMLTemplateElement>('#sanctuary')!.content.cloneNode(true));
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  // CSS resolves a relative custom property against the stylesheet's assets/
  // folder. Resolve it against the game page first, including on nested paths.
  const background = new URL(legacy('biomes/santuari.jpg'), document.baseURI);
  get('.sanctuary').style.setProperty('--sanctuary', 'url("' + background.href + '")');

  const start = get<HTMLButtonElement>('#start');
  const resume = get<HTMLButtonElement>('#resume');
  const music = new Audio();
  const purchaseSound = new Audio();
  music.loop = true;
  music.volume = 0.35;
  purchaseSound.volume = 0.55;
  const play = (audio: HTMLAudioElement, file: string) => {
    if (!audio.src) audio.src = legacy('assets/' + file + '.ogg');
    // A blocked or unsupported audio format must not prevent a purchase.
    void audio.play().catch(() => {});
  };
  const sound = get<HTMLButtonElement>('#sound');
  function updateSound() {
    sound.textContent = save.muted ? 'Activar so' : 'Silenciar so';
    if (save.muted) {
      music.pause();
      purchaseSound.pause();
    }
  }
  root.addEventListener('click', event => {
    if (!save.muted && music.paused && event.target !== start && event.target !== resume && event.target !== sound) play(music, 'musica_menu');
  });
  window.addEventListener('pagehide', () => {
    music.pause();
    purchaseSound.pause();
  });

  function persist(candidate: Save) {
    if (!writeSave(candidate)) {
      get('#save-error').textContent = 'No s’ha pogut desar el canvi. Comprova que el navegador permeti desar dades.';
      return false;
    }
    get('#save-error').textContent = '';
    save = candidate;
    return true;
  }
  sound.onclick = () => {
    if (!persist({...save, muted: !save.muted})) return;
    updateSound();
    if (!save.muted) play(music, 'musica_menu');
  };
  for (const [trigger, panel] of [['#help', '#instructions'], ['.medals', '#awards'], ['#credits', '#about']]) {
    get(trigger).onclick = () => get<HTMLDialogElement>(panel).showModal();
  }

  const difficulty = get<HTMLSelectElement>('#difficulty');
  for (const mode of modes) difficulty.add(new Option(difficulties[mode], mode));
  difficulty.value = save.run?.difficulty ?? 'normal';
  start.disabled = resume.disabled = needsKeyboard;
  get('#keyboard-note').hidden = !needsKeyboard;

  function go(run: NonNullable<Save['run']>) {
    const url = new URL('?campaign=1', location.href);
    location.assign(gameURL(url.href, run)!.href);
  }
  start.onclick = () => {
    if (save.run && !confirm('Vols començar una partida nova? Perdràs el progrés de la partida actual, però conservaràs els punts, les millores i les medalles.')) return;
    const run = {level: 1, deaths: 0, variant: 1, difficulty: difficulty.value as Difficulty, character: selected};
    if (persist({...save, run})) go(run);
  };
  resume.onclick = () => { if (save.run) go(save.run); };

  function showRun() {
    const run = save.run;
    resume.hidden = !run;
    start.classList.toggle('primary', !run);
    if (run) {
      get('#progress').textContent = 'Santuari · ' + run.level + ' de ' + FINAL_LEVEL;
      get('#sanctuary-title').textContent = biomeFor(run.level).name;
      get('#run-details').textContent = [run.character, difficulties[run.difficulty], run.deaths + (run.deaths === 1 ? ' mort' : ' morts')].join(' · ');
      resume.textContent = 'Continuar · nivell ' + run.level;
    } else {
      get('#progress').textContent = 'Aventura · ' + FINAL_LEVEL + ' nivells';
      get('#sanctuary-title').textContent = 'Santuari';
      get('#run-details').textContent = 'Recull totes les Poké Balls per obrir la porta al nivell següent.';
    }
  }

  const notice = get('#notice');
  const shop = get('.shop');
  const picks = get('.picks');
  function showShop() {
    get('#owner').textContent = '· ' + selected;
    get('.menu-bar').textContent = 'Punts disponibles: ' + save.points;
    notice.textContent = 'Guanyes els punts de les Poké Balls quan completes el nivell.';
    shop.replaceChildren();
    for (const [index, item] of upgrades[selected].entries()) {
      const current = rank(save, selected, item.id);
      const maximum = item.costs.length;
      const card = document.createElement('article');
      const heading = document.createElement('h3');
      heading.textContent = item.name;
      const meter = document.createElement('div');
      meter.className = 'rank';
      for (let i = 0; i < maximum; i++) {
        const part = document.createElement('span');
        if (i < current) part.className = 'owned';
        meter.append(part);
      }
      meter.append(current + '/' + maximum);
      const description = document.createElement('p');
      description.textContent = item.description;
      const button = document.createElement('button');
      button.disabled = current === maximum || save.points < item.costs[current];
      button.textContent = current === maximum ? 'Màxim' : item.costs[current] + ' punts · Millorar';
      button.setAttribute('aria-label', button.textContent + ' · ' + item.name);
      button.onclick = () => {
        const next = structuredClone(save);
        if (!purchase(next, selected, item.id) || !persist(next)) return;
        if (!save.muted) {
          purchaseSound.currentTime = 0;
          play(purchaseSound, 'millorar_abilitat');
        }
        showShop();
        notice.textContent = item.name + ' · Nivell ' + (current + 1) + ' de ' + maximum + '. Et queden ' + save.points + ' punts.';
        // Keep keyboard focus near the purchased item, even if it is now at max rank.
        const newCard = shop.children[index] as HTMLElement;
        newCard.tabIndex = -1;
        (newCard.querySelector<HTMLElement>('button:enabled') ?? newCard).focus({preventScroll: true});
      };
      card.append(heading, meter, description, button);
      shop.append(card);
    }
  }

  for (const name of Object.keys(characters) as CharacterName[]) {
    const button = document.createElement('button');
    const img = document.createElement('img');
    img.src = import.meta.env.BASE_URL + 'actors/players/' + name.toLowerCase() + '/portrait.png';
    img.alt = '';
    button.dataset.character = name;
    button.append(img, name);
    button.classList.toggle('chosen', selected === name);
    button.setAttribute('aria-pressed', String(selected === name));
    button.onclick = () => {
      selected = name;
      for (const pick of Array.from(picks.children)) {
        pick.classList.toggle('chosen', pick === button);
        pick.setAttribute('aria-pressed', String(pick === button));
      }
      showShop();
    };
    picks.append(button);
  }

  const steps = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -3], ['ArrowDown', 3]]);
  picks.onkeydown = event => {
    const direction = steps.get(event.key);
    if (!direction) return;
    event.preventDefault();
    const buttons = Array.from(picks.querySelectorAll('button'));
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    const next = buttons[(index + direction + buttons.length) % buttons.length];
    next.focus();
    next.click();
  };
  updateSound();
  showRun();
  showShop();
  showRecords(root, save);
}
