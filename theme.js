// Light/dark mode, remembered across pages
(function () {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const save = isDark => { try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {} };
  const existing = document.getElementById('btn-theme');
  if (existing) { // compiler page: compiler.js already switches the colors
    existing.style.display = '';
    existing.addEventListener('click', () => save(document.body.classList.contains('light-theme')));
    if (dark) existing.click();
    return;
  }
  const btn = document.createElement('button');
  btn.className = 'theme-toggle';
  const apply = isDark => {
    document.body.classList.toggle('dark', isDark);
    btn.textContent = isDark ? '☀️ Light mode' : '🌙 Dark mode';
  };
  btn.onclick = () => { const next = !document.body.classList.contains('dark'); apply(next); save(next); };
  apply(dark);
  document.body.appendChild(btn);
})();
