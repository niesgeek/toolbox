/* Runs before first paint: resolve AUTO/LIGHT/DARK without flashing. */
(function () {
  var pref = 'auto';
  try { pref = localStorage.getItem('boxwz_theme') || 'auto'; } catch (e) {}
  if (['auto', 'light', 'dark'].indexOf(pref) < 0) pref = 'auto';
  var dark = pref === 'dark' ||
    (pref === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.themePref = pref;
})();
