/* One switch and one preference shared by every page and collection layout. */
(function () {
  'use strict';
  const root = document.documentElement;
  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'theme-toggle';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-label', 'Night mode');
  button.innerHTML = '<span class="theme-toggle-thumb" aria-hidden="true"></span>' +
    '<svg class="theme-toggle-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>' +
    '<svg class="theme-toggle-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 13.1A8.6 8.6 0 0 1 10.9 3.5a8.6 8.6 0 1 0 9.6 9.6Z"/></svg>';

  let explicit = null;
  try { explicit = localStorage.getItem('portfolio-theme'); } catch (_) { /* Storage can be disabled. */ }
  function apply(theme) {
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    root.style.backgroundColor = theme === 'dark' ? '#16191f' : '#f6f3ea';
    button.setAttribute('aria-checked', String(theme === 'dark'));
    button.title = theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode';
    window.dispatchEvent(new Event('themechange'));
  }
  button.addEventListener('click', function () {
    explicit = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(explicit);
    try { localStorage.setItem('portfolio-theme', explicit); } catch (_) { /* Keep the switch usable. */ }
  });
  preference.addEventListener('change', function () {
    if (explicit !== 'light' && explicit !== 'dark') apply(preference.matches ? 'dark' : 'light');
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== 'portfolio-theme' && event.key !== null) return;
    explicit = event.newValue;
    apply(explicit === 'light' || explicit === 'dark' ? explicit : preference.matches ? 'dark' : 'light');
  });
  apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
  document.body.appendChild(button);
})();
