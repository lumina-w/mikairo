// Sets the theme before first paint: saved choice, else the system preference.
(function () {
  var theme = 'light';
  try {
    var saved = localStorage.getItem('kairo-theme');
    if (saved === 'light' || saved === 'dark') {
      theme = saved;
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark';
    }
  } catch (e) {
    // Storage blocked: keep the light default.
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
