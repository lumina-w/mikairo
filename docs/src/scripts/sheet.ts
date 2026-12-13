// Bottom sheet menu below 1024 px: open from the header button, close with the close
// button, the scrim, a link or Escape; focus is trapped inside and returns to the
// trigger on close (ui/docs/design/docs/accessibility.md, "Dialogs and sheets").
const root = document.querySelector<HTMLElement>('[data-sheet]');
const panel = root?.querySelector<HTMLElement>('[data-sheet-panel]');
let trigger: HTMLElement | null = null;

const focusables = (): HTMLElement[] =>
  panel
    ? Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
    : [];

function open(from: HTMLElement) {
  if (!root) return;
  trigger = from;
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  from.setAttribute('aria-expanded', 'true');
  root.querySelector<HTMLElement>('button[data-sheet-close]')?.focus();
}

function close() {
  if (!root || root.hidden) return;
  root.hidden = true;
  document.body.style.overflow = '';
  trigger?.setAttribute('aria-expanded', 'false');
  trigger?.focus();
}

document.querySelectorAll<HTMLElement>('[data-sheet-open]').forEach((b) => {
  b.setAttribute('aria-expanded', 'false');
  b.addEventListener('click', () => open(b));
});
root?.querySelectorAll('[data-sheet-close]').forEach((b) => b.addEventListener('click', close));
root?.querySelectorAll('a[href]').forEach((a) => a.addEventListener('click', close));

document.addEventListener('keydown', (e) => {
  if (!root || root.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    close();
    return;
  }
  if (e.key !== 'Tab') return;
  const list = focusables();
  if (list.length === 0) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});
