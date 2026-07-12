/* ay-framework Human Guides — shared JS
   copy-to-clipboard + light/dark theme toggle
*/

/* ── Theme ── */
(function() {
  const stored = localStorage.getItem('ay-theme');
  const sys    = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = stored || sys;
})();

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('ay-theme', next);
  document.querySelectorAll('.theme-btn').forEach(b => {
    b.textContent = next === 'dark' ? '☀' : '☾';
    b.title = next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  });
}

/* ── Copy to clipboard ── */
document.addEventListener('DOMContentLoaded', () => {
  /* theme button initial label */
  const theme = document.documentElement.dataset.theme;
  document.querySelectorAll('.theme-btn').forEach(b => {
    b.textContent = theme === 'dark' ? '☀' : '☾';
    b.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  });

  document.querySelectorAll('.copy-btn[data-copy], .copy-btn[data-copy-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      let text = btn.dataset.copy;
      if (!text && btn.dataset.copyTarget) {
        const el = document.querySelector(btn.dataset.copyTarget);
        text = el ? el.innerText : '';
      }
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 2000);
      });
    });
  });
});

/* Inline helper */
function copyCode(btn, text) {
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 2000);
  });
}
