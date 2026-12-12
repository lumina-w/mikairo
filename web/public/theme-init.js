// Runs before the first paint. Reads only non-sensitive UI preferences.
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem('kairo.theme');
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
    var lang = localStorage.getItem('kairo.lang');
    if (lang === 'es' || lang === 'en') root.setAttribute('lang', lang);
  } catch (e) {
    /* Storage unavailable: the OS theme and the default language apply. */
  }
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      root.setAttribute('data-theme-ready', '');
    });
  });
})();
