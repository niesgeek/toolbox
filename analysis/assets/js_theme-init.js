
```
/* BOX.WZ.ORG — resolve color theme before first paint (no FOUC) */
(function () {
  var root = document.documentElement;
  var pref = 'system';
  try {
    var saved = localStorage.getItem('boxwz_theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') pref = saved;
  } catch (err) { /* storage unavailable */ }
  var dark = pref === 'dark';
  if (pref === 'system') {
    try {
      dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (err) { dark = false; }
  }
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-theme-pref', pref);
  try {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0B0D09' : '#F4F5F3');
  } catch (err) { /* ignore */ }
})();
```
