// Client-side search over /<lang>/search-index.json, built from the guide pages of the
// language of the page. Accents and case are ignored.
interface Entry {
  url: string;
  title: string;
  group: string;
  summary: string;
  headings: string[];
  text: string;
}
interface Indexed extends Entry {
  f: { title: string; heads: string; text: string };
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const cache = new Map<string, Promise<Indexed[]>>();

function load(lang: string): Promise<Indexed[]> {
  let p = cache.get(lang);
  if (!p) {
    p = fetch(`/${lang}/search-index.json`)
      .then((r) => r.json() as Promise<Entry[]>)
      .then((rows) =>
        rows.map((e) => ({
          ...e,
          f: { title: fold(e.title), heads: fold(e.headings.join(' ')), text: fold(e.text) },
        })),
      )
      .catch(() => []);
    cache.set(lang, p);
  }
  return p;
}

function score(e: Indexed, tokens: string[]): number {
  let total = 0;
  for (const t of tokens) {
    const inTitle = e.f.title.includes(t);
    const inHeads = e.f.heads.includes(t);
    const inText = e.f.text.includes(t);
    if (!inTitle && !inHeads && !inText) return 0;
    total += (inTitle ? 10 : 0) + (inHeads ? 4 : 0) + (inText ? 1 : 0);
  }
  return total;
}

function row(e: Entry, selected: boolean, id: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.className = 'res-row';
  a.href = e.url;
  a.id = id;
  a.setAttribute('role', 'option');
  a.setAttribute('aria-selected', String(selected));
  const t = document.createElement('span');
  t.className = 'res-title';
  t.textContent = e.title;
  const m = document.createElement('span');
  m.className = 'res-meta';
  m.textContent = `${e.group} · ${e.summary}`;
  a.append(t, m);
  return a;
}

document.querySelectorAll<HTMLElement>('[data-search]').forEach((root) => {
  const input = root.querySelector<HTMLInputElement>('[data-search-input]');
  const box = root.querySelector<HTMLElement>('[data-search-results]');
  const lang = root.dataset.lang ?? 'es';
  if (!input || !box) return;
  let current = -1;

  const rows = () => Array.from(box.querySelectorAll<HTMLAnchorElement>('.res-row'));
  const close = () => {
    box.hidden = true;
    box.replaceChildren();
    current = -1;
    input.removeAttribute('aria-activedescendant');
  };
  const select = (i: number) => {
    const r = rows();
    if (r.length === 0) return;
    current = (i + r.length) % r.length;
    r.forEach((el, n) => el.setAttribute('aria-selected', String(n === current)));
    input.setAttribute('aria-activedescendant', r[current].id);
    r[current].scrollIntoView({ block: 'nearest' });
  };

  const run = async () => {
    const q = fold(input.value.trim());
    if (q.length < 2) return close();
    const tokens = q.split(/\s+/).filter(Boolean);
    const hits = (await load(lang))
      .map((e) => ({ e, s: score(e, tokens) }))
      .filter((h) => h.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8);
    box.replaceChildren();
    if (hits.length === 0) {
      const none = document.createElement('p');
      none.className = 'res-empty';
      none.setAttribute('role', 'status');
      none.textContent = input.dataset.empty ?? '';
      box.append(none);
      current = -1;
    } else {
      hits.forEach((h, i) => box.append(row(h.e, i === 0, `${box.id}-${i}`)));
      select(0);
    }
    box.hidden = false;
  };

  input.addEventListener('focus', () => void load(lang));
  input.addEventListener('input', () => void run());
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      select(current + 1);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      select(current - 1);
    } else if (ev.key === 'Enter') {
      const target = rows()[Math.max(current, 0)];
      if (target) window.location.href = target.href;
    } else if (ev.key === 'Escape' && !box.hidden) {
      ev.stopPropagation();
      close();
    }
  });
  document.addEventListener('click', (ev) => {
    if (!root.contains(ev.target as Node)) close();
  });
});
