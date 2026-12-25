// Локальная навигация и переключатель оформления на /__ABOUT_PATH__about/.
(() => {
  const root = document.getElementById('disc-founder-__LANG__');
  const theme = root.querySelector('.df-theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', String(dark));
  }
  const followSystem = () => applyTheme(system.matches);
  followSystem();
  system.addEventListener('change', followSystem);
  theme.addEventListener('click', () => {
    system.removeEventListener('change', followSystem);
    applyTheme(theme.getAttribute('aria-pressed') !== 'true');
  });

  const toggle = root.querySelector('.df-hamb');
  const menu = root.querySelector('#df-menu');
  const icon = toggle.querySelector('path');
  const bars = icon.getAttribute('d');
  function showMenu(open) {
    menu.toggleAttribute('data-shown', open);
    toggle.setAttribute('aria-expanded', String(open));
    icon.setAttribute('d', open ? 'M5 5 19 19M19 5 5 19' : bars);
    if (open) {
      menu.scrollTop = 0;
      menu.querySelector('a').focus({ preventScroll: true });
    }
  }
  toggle.addEventListener('click', () => showMenu(!menu.hasAttribute('data-shown')));
  document.addEventListener('click', event => {
    if (menu.hasAttribute('data-shown') && !toggle.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.hasAttribute('data-shown')) {
      showMenu(false);
      toggle.focus();
    }
  });
  matchMedia('(max-width:__MENU_WIDTH__px)').addEventListener('change', () => showMenu(false));
})();
