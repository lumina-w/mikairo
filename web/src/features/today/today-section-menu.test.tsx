import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type TodayGroup, TodayGroupedSection, TodaySection } from '@/features/today/today-section';
import { TodaySectionMenu, TodaySections } from '@/features/today/today-section-menu';
import { renderUi } from '@/test/render';

const area = (key: string, done: number, total: number): TodayGroup => ({
  key: `area/${key}`,
  label: key,
  color: 'teal',
  done,
  total,
  subgroups: [{ key: 'all', items: [<li key={key}>{`fila ${key}`}</li>] }],
});
const day = '2026-11-09';

function Page({ blocks = true, met = 1 }: { blocks?: boolean; met?: number }) {
  return (
    <TodaySections>
      <TodaySectionMenu />
      {blocks ? (
        <TodaySection
          id="blocks"
          title="Bloques de hoy"
          progress="0 de 1 terminado"
          groups={[{ key: 'blocks', items: [<li key="a">Bloque</li>] }]}
        />
      ) : null}
      <TodayGroupedSection
        id="build"
        day={day}
        title="Hábitos a implementar"
        progress={`${met} de 5`}
        groups={[area('Salud', 1, 3), area('Educación', 2, 2)]}
      />
      <TodayGroupedSection id="tasks" day={day} title="Tareas" groups={[area('Ocio', 0, 1)]} />
    </TodaySections>
  );
}

const trigger = () => screen.getByRole('button', { name: 'Ir a una sección' });
const panel = () => screen.getByRole('dialog', { name: 'Ir a una sección' });
const entries = () =>
  within(panel())
    .getAllByRole('button')
    .map((entry) => entry.textContent);
const scrollIntoView = vi.fn<(this: Element, options?: ScrollIntoViewOptions) => void>();

beforeEach(() => {
  localStorage.removeItem('kairo.todayGroups');
  scrollIntoView.mockReset();
  // jsdom has no layout, so it does not scroll.
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe('the menu of the sections of Today', () => {
  it('lists what the page shows, in its order, with the figures of the titles', async () => {
    const { user, rerender } = renderUi(<Page blocks={false} />);
    // A section that comes later still takes its place in the page.
    rerender(<Page />);
    await user.click(trigger());
    expect(entries()).toEqual([
      'Bloques de hoy 0 de 1 terminado',
      'Hábitos a implementar 1 de 5',
      'Salud 1 de 3',
      'Educación 2 de 2',
      'Tareas',
    ]);
    rerender(<Page blocks={false} met={2} />);
    expect(entries().slice(0, 2)).toEqual(['Hábitos a implementar 2 de 5', 'Salud 1 de 3']);
  });

  it('goes to a section: the page scrolls and the focus moves to it', async () => {
    const { user } = renderUi(<Page />);
    await user.click(trigger());
    await user.click(within(panel()).getByRole('button', { name: 'Tareas' }));
    const section = screen.getByRole('region', { name: 'Tareas' });
    await waitFor(() => expect(section).toHaveFocus());
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'smooth' });
    expect(scrollIntoView.mock.contexts[0]).toBe(section);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a closed group before it goes to it, and leaves an open one open', async () => {
    const { user } = renderUi(<Page />);
    const group = (name: string) => screen.getByRole('button', { name, expanded: true });
    expect(screen.getByRole('button', { name: 'Educación', expanded: false })).toBeVisible();
    await user.click(trigger());
    await user.click(within(panel()).getByRole('button', { name: 'Educación 2 de 2' }));
    await waitFor(() => expect(group('Educación')).toHaveFocus());
    expect(scrollIntoView.mock.contexts[0]).toHaveAttribute('data-group', 'area/Educación');
    await user.click(trigger());
    await user.click(within(panel()).getByRole('button', { name: 'Salud 1 de 3' }));
    await waitFor(() => expect(group('Salud')).toHaveFocus());
  });

  it('does not animate the scroll under reduced motion', async () => {
    const media = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query.includes('reduced-motion'),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    const { user } = renderUi(<Page />);
    await user.click(trigger());
    await user.click(within(panel()).getByRole('button', { name: 'Tareas' }));
    await waitFor(() =>
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' }),
    );
    media.mockRestore();
  });

  it('marks the section being read as the page scrolls', async () => {
    const { user } = renderUi(<Page />);
    const tops: Record<string, number> = { 'Bloques de hoy': -900, Hábitos: 50, Tareas: 700 };
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const title = this.querySelector('h2')?.textContent ?? '';
      const top = Object.entries(tops).find(([name]) => title.startsWith(name))?.[1] ?? 0;
      return new DOMRect(0, top, 0, 0);
    });
    const current = () =>
      within(panel())
        .getAllByRole('button')
        .filter((entry) => entry.getAttribute('aria-current') === 'location')
        .map((entry) => entry.textContent);
    await user.click(trigger());
    expect(current()).toEqual(['Hábitos a implementar 1 de 5']);
    tops['Tareas'] = 100;
    window.dispatchEvent(new Event('scroll'));
    await waitFor(() => expect(current()).toEqual(['Tareas']));
    vi.restoreAllMocks();
  });

  it('does not show with a single section and nothing to jump to', () => {
    renderUi(
      <TodaySections>
        <TodayGroupedSection id="tasks" day={day} title="Tareas" groups={[area('Ocio', 0, 1)]} />
      </TodaySections>,
    );
    expect(screen.queryByRole('button', { name: 'Ir a una sección' })).not.toBeInTheDocument();
  });
});
