import { mobile } from './core/config';
import { readSave, saveKey } from './save/profile';
import { gameURL, sanctuaryURL } from './levels/routing';
import { showMenu } from './ui/menu';

const profile = readSave();
const target = gameURL(location.href, profile.run);
const status = document.querySelector<HTMLElement>('#status')!;

// Back/forward cache can resurrect an old shop, or a level that already paid out.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
window.addEventListener('storage', (event) => {
  if (event.key === saveKey || event.key === null) location.reload();
});

if (!target) {
  if (new URLSearchParams(location.search).get('campaign') === '1')
    history.replaceState(null, '', sanctuaryURL(location.href));
  showMenu(profile);
} else if (mobile()) {
  status.textContent = 'Per jugar cal un teclat. ';
  const link = document.createElement('a');
  link.href = sanctuaryURL(location.href);
  link.textContent = 'Torna al santuari';
  status.append(link);
} else {
  if (target.href !== location.href) history.replaceState(null, '', target.href);
  import('./game')
    .then(({ startGame }) => startGame(profile, target))
    .catch((error) => {
      status.textContent = 'No s’ha pogut iniciar el joc. Torna a carregar la pàgina.';
      console.error(error);
    });
}
