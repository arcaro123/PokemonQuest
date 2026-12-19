const $ = (id) => document.getElementById(id);
const routes = window.routes;
const key = 'pq-private-review-v1';
let notes = {};
let index = 0,
  mode = false,
  detailMode = false;
try {
  notes = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const team = ['Pikachu', 'Jolteon', 'Flareon', 'Vaporeon', 'Leafeon', 'Umbreon'];
$('team').innerHTML = team
  .map(
    (name) =>
      '<a href="#equip"><img alt="' +
      name +
      '" src="../actors/players/' +
      name.toLowerCase() +
      '/portrait.png"></a>',
  )
  .join('');
function renderRoute(r, plan) {
  if (!plan) return `<img width="1024" height="720" src="${r.id}.webp" alt="Nivell ${r.id} · ${r.title}">`;
  const terrain = ([x, y, w], floor) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${floor ? 720 - y : 30}" rx="3" fill="${floor ? '#365d56' : '#326384'}"/><path d="M${x} ${y}h${w}" stroke="${floor ? '#98ebbb' : '#97d8ff'}" stroke-width="8"/>`;
  return `<svg role="img" aria-label="Plànol del nivell ${r.id}" viewBox="0 0 1024 720" xmlns="http://www.w3.org/2000/svg">
  <rect width="1024" height="720" fill="#0b1c29"/>
  <g stroke="#223447" stroke-width="2">${Array.from({ length: 16 }, (_, i) => '<path d="M' + i * 64 + ' 0v720M0 ' + i * 64 + 'h1024"/>').join('')}</g>
  <g font-family="system-ui" font-weight="600" font-size="26">
  <text x="34" y="52" fill="#97d8ff">Plataforma</text><text x="225" y="52" fill="#98ebbb">Terra</text><text x="347" y="52" fill="#ff986f">Forat</text>
  <text x="987" y="52" text-anchor="end" fill="#809fac">${r.id} · ${r.biome}</text>
  <rect y="705" width="1024" height="15" fill="#ff986f"/>
  ${r.ground.map((q) => terrain(q, true)).join('')}${r.shelves.map((q) => terrain(q, false)).join('')}
  ${r.balls.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" stroke="#fff7cf" stroke-width="4" fill="#f3bd51"/>`).join('')}
  <path d="M120 666v-82h52l-14 15 14 15h-52" stroke-width="5" stroke="#7cf0ca" fill="#7cf0ca"/>
  ${r.level < 11 ? `<path d="M925 ${r.ground.at(-1)[1] - 4}v-49a23 23 0 0 1 46 0v49z" fill="#fff3cd" stroke="#d59452" stroke-width="6"/>` : '<text x="650" y="130" fill="#e1a7ff">Combat final</text>'}</g></svg>`;
}
const code = (r) => '<span class="id">' + r.id + '</span>' + r.title;
const stats = (r) => {
  const gaps = r.ground.filter(([x], n) => n > 0 && x > r.ground[n - 1][0] + r.ground[n - 1][2]).length;
  return [
    r.level === 11 ? 'Giratina' : r.count + ' enemics',
    r.shelves.length + ' plataformes',
    gaps === 0 ? 'Sense forats' : gaps === 1 ? '1 forat' : gaps + ' forats',
  ].join(' · ');
};
const groups = Array.from({ length: 11 }, (_, n) => routes.slice(n * 3, n * 3 + 3));
$('nav').innerHTML = groups
  .map(([r]) => `<a href="#n${r.level}" aria-label="Nivell ${r.level}">${r.level}</a>`)
  .join('');
$('grid').innerHTML = groups
  .map(
    (group) => `<section id="n${group[0].level}">
  <div class="title"><b>Nivell ${group[0].level}</b><h2>${group[0].biome}</h2></div>
  <div class="cards">${group
    .map(
      (
        r,
      ) => `<article><button class="preview" data-id="${r.id}" aria-label="Amplia ${r.id} · ${r.title}">${renderRoute(r, false)}</button>
    <div class="cardInfo"><h3>${code(r)}</h3><span class="state" id="mark${r.id}"></span></div>
    <div class="info">${stats(r)}</div>
    <div class="playrow"><button data-id="${r.id}">Revisa ${r.id}</button><a href="../${r.url}" target="_blank" rel="noopener">Prova ${r.id}</a></div>
    </article>`,
    )
    .join('')}</div></section>`,
  )
  .join('');
const previews = document.querySelectorAll('.preview');
function sync() {
  let count = 0;
  for (const r of routes) {
    const tag = $('mark' + r.id),
      item = notes[r.id];
    tag.textContent = item?.vote === 'yes' ? '✓' : item?.vote === 'no' ? 'Retoc' : item?.note ? 'Nota' : '';
    tag.classList.toggle('ok', item?.vote === 'yes');
    if (tag.textContent) count++;
  }
  $('counter').textContent = count + '/33';
  for (const v of ['yes', 'no'])
    $(v).setAttribute('aria-pressed', String(notes[routes[index].id]?.vote === v));
}
function update(k, value) {
  const id = routes[index].id;
  notes[id] ??= {};
  notes[id][k] = value;
  sync();
  try {
    localStorage.setItem(key, JSON.stringify(notes));
  } catch {
    $('notice').textContent =
      'El navegador no permet desar les marques. Copia el resum abans de tancar aquesta pàgina.';
  }
}
function display(n) {
  index = (n + routes.length) % routes.length;
  const r = routes[index];
  $('name').innerHTML = code(r);
  $('stage').innerHTML = renderRoute(r, detailMode);
  $('play').href = '../' + r.url;
  $('play').textContent = 'Prova ' + r.id + '';
  $('swap').textContent = detailMode ? 'Captura' : 'Plànol';
  $('note').value = notes[r.id]?.note || '';
  sync();
}
$('grid').addEventListener('click', (event) => {
  const id = event.target.closest('button')?.dataset.id;
  if (!id) return;
  detailMode = mode;
  display(routes.findIndex((r) => r.id === id));
  $('detail').showModal();
});
$('mode').onclick = () => {
  mode = !mode;
  $('mode').setAttribute('aria-pressed', String(mode));
  $('mode').textContent = mode ? 'Veure captures' : 'Veure plànols';
  document.querySelector('.legend span').textContent = mode
    ? 'El banderí marca l’inici i els cercles són les Poké Balls.'
    : 'Captures en dificultat normal';
  routes.forEach((r, i) => (previews[i].innerHTML = renderRoute(r, mode)));
};
$('prev').onclick = () => display(index - 1);
$('next').onclick = () => display(index + 1);
$('swap').onclick = () => {
  detailMode = !detailMode;
  display(index);
};
$('detail').onkeydown = (event) => {
  if (event.target === $('note')) return;
  if (event.key === 'ArrowRight') display(index + 1);
  if (event.key === 'ArrowLeft') display(index - 1);
};
$('note').oninput = (e) => update('note', e.target.value);
for (const v of ['yes', 'no'])
  $(v).onclick = () => update('vote', notes[routes[index].id]?.vote === v ? '' : v);
for (const b of document.querySelectorAll('.close')) b.onclick = () => b.closest('dialog').close();
$('report').onclick = () => {
  const text = [];
  for (const [vote, label] of [
    ['yes', 'M’agraden'],
    ['no', 'Per retocar'],
  ]) {
    const chosen = routes.filter((r) => notes[r.id]?.vote === vote);
    if (chosen.length) text.push(label + ' · ' + chosen.map((r) => r.id).join(', '));
  }
  for (const r of routes) {
    const note = notes[r.id]?.note?.trim();
    if (note) text.push(r.id + ' · ' + note);
  }
  $('result').value = text.join('\n') || '';
  $('result').placeholder =
    'Encara no hi ha cap marca. Obre una variant per triar si t’agrada o si cal retocar-la.';
  $('copied').textContent = '';
  $('copy').disabled = !text.length;
  $('summary').showModal();
};
$('copy').onclick = async () => {
  $('result').select();
  try {
    await navigator.clipboard.writeText($('result').value);
    $('copied').textContent = 'Resum copiat.';
  } catch {
    $('copied').textContent = 'Prem Ctrl+C o ⌘C per copiar-lo.';
  }
};
const track = () => {
  const n = groups.filter(
    ([r]) => $('n' + r.level).getBoundingClientRect().top <= window.innerHeight * 0.42,
  ).length;
  Array.from($('nav').children).forEach((a, i) =>
    a.toggleAttribute('aria-current', i === Math.max(0, n - 1)),
  );
};
window.addEventListener('scroll', track, { passive: true });
sync();
track();

// Reuse the game's actual pose sheets. The card frame stays fixed while animating.
const cast = ['0,4', '0,8', '0,9', '1', '1', '1'];
$('cast').innerHTML = team
  .map(
    (name, i) =>
      `<figure><i aria-hidden="true"></i><figcaption><b>${name}</b><small>${cast[i]} m</small></figcaption></figure>`,
  )
  .join('');
const sheets = [...document.querySelectorAll('#cast i')];
const clips = {
  idle: 'Repòs',
  run: 'Cursa',
  jump: 'Salt',
  duck: 'Ajupit',
  attack: 'Atac',
  special: 'Especial',
};
let pose = 'idle',
  timer,
  tick = 0;
const displayPose = (key, resume = false) => {
  clearInterval(timer);
  pose = key;
  for (const b of $('poses').querySelectorAll('[data-pose]'))
    b.setAttribute('aria-pressed', String(b.dataset.pose === key));
  for (const [i, sheet] of sheets.entries()) {
    sheet.style.backgroundImage = 'url(../actors/players/' + team[i].toLowerCase() + '/' + key + '.png)';
    sheet.style.backgroundSize = key === 'duck' ? '100% 100%' : '300% 300%';
  }
  if (!resume) tick = 0;
  const draw = () => {
    for (const [i, sheet] of sheets.entries()) {
      let f = key === 'duck' ? 0 : tick % 9;
      if (key === 'idle')
        f = i < 3 ? [0, 1, 2, 3, 4, 5, 7, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8][tick % 17] : tick % 8;
      if (key === 'run') f = i < 3 ? tick % 8 : 1 + (tick % (i === 4 ? 6 : 7));
      if (key === 'jump' && i >= 3) f = i === 3 ? 4 + (tick % 5) : i === 4 ? 5 + (tick % 4) : f;
      sheet.style.backgroundPosition = (f % 3) * 50 + '% ' + Math.floor(f / 3) * 50 + '%';
    }
    tick++;
  };
  draw();
  if (key !== 'duck' && !($('freeze').getAttribute('aria-pressed') === 'true'))
    timer = setInterval(draw, key === 'idle' ? 140 : key === 'run' ? 80 : 95);
};
for (const [key, label] of Object.entries(clips)) {
  const b = document.createElement('button');
  b.textContent = label;
  b.dataset.pose = key;
  b.onclick = () => displayPose(key);
  $('poses').append(b);
}
const freeze = document.createElement('button');
freeze.id = 'freeze';
freeze.textContent = 'Pausa';
$('poses').append(freeze);
freeze.style.marginLeft = 'auto';
function setMotion(value) {
  freeze.textContent = value ? 'Reprèn' : 'Pausa';
  freeze.setAttribute('aria-pressed', String(value));
  if (value) clearInterval(timer);
  else displayPose(pose, true);
}
freeze.onclick = () => setMotion(freeze.getAttribute('aria-pressed') !== 'true');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) setMotion(true);
else freeze.setAttribute('aria-pressed', 'false');
displayPose('idle');
