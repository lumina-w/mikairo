import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createOrganizeMemory,
  OrganizeMemoryContext,
} from '@/features/today/organize/organize-memory';
import { useOrganize } from '@/features/today/organize/use-organize';
import { TodaySection } from '@/features/today/today-section';
import { renderUi } from '@/test/render';

interface Item {
  name: string;
  area: string;
}
const plans: Item[] = [
  { name: 'Viaje', area: 'fun' },
  { name: 'Casa', area: 'home' },
  { name: 'Mudanza', area: 'home' },
];

function Section({ items = plans }: { items?: readonly Item[] }) {
  const areas = [
    { value: 'fun', label: 'Ocio' },
    { value: 'home', label: 'Hogar' },
    { value: 'work', label: 'Trabajo' },
  ];
  const { groups, section, sheet } = useOrganize({
    id: 'savings',
    title: 'Ahorro',
    items,
    nameOf: (item) => item.name,
    emptyText: 'No hay ahorros',
    filters: [
      {
        id: 'area',
        label: 'Área',
        allLabel: 'Todas',
        countLabel: (count) => `${count} áreas`,
        options: areas,
        valueOf: (item) => item.area,
      },
    ],
    groupings: [
      {
        value: 'area',
        label: 'Por área',
        groupOf: (item) => {
          const area = areas.find(({ value }) => value === item.area);
          return area && { levels: [{ key: area.value, label: area.label }] };
        },
      },
      { value: 'none', label: 'Sin grupos' },
    ],
    sorts: [
      { value: 'name', label: 'Nombre' },
      { value: 'last', label: 'Al revés', compare: (a, b) => b.name.localeCompare(a.name) },
    ],
  });
  return (
    <>
      <TodaySection
        id="savings"
        title="Ahorro"
        {...section}
        groups={groups.map(({ key, levels, items: list }) => ({
          key,
          ...(levels.length > 0
            ? { path: levels.map(({ label }) => ({ label, href: '/habits' })) }
            : {}),
          items: list.map(({ name }) => (
            <li key={name} data-testid="plan">
              {name}
            </li>
          )),
        }))}
      />
      {sheet}
    </>
  );
}

const shown = () => screen.queryAllByTestId('plan').map((item) => item.textContent);
const openButton = (name: string | RegExp = /^Filtrar y organizar/) =>
  screen.getByRole('button', { name });
const field = (name: string) => screen.getByRole('combobox', { name });
const option = (name: string) => screen.getByRole('option', { name });
const apply = () => screen.getByRole('button', { name: 'Aplicar' });

beforeEach(() => localStorage.clear());

describe('useOrganize', () => {
  it('keeps its filters after leaving the screen only where the page remembers them', async () => {
    const user = userEvent.setup();
    const pick = async () => {
      await user.click(openButton());
      await user.click(field('Área'));
      await user.click(option('Hogar'));
      await user.keyboard('{Escape}');
      await user.click(apply());
    };
    const memory = createOrganizeMemory();
    const page = (on: boolean, kept: boolean) =>
      kept ? (
        <OrganizeMemoryContext value={memory}>{on ? <Section /> : null}</OrganizeMemoryContext>
      ) : on ? (
        <Section />
      ) : null;
    for (const kept of [true, false]) {
      const { rerender, unmount } = renderUi(page(true, kept));
      await pick();
      expect(shown()).toEqual(['Casa', 'Mudanza']);
      rerender(page(false, kept));
      expect(shown()).toEqual([]);
      rerender(page(true, kept));
      expect(shown()).toHaveLength(kept ? 2 : 3);
      unmount();
    }
  });

  it('filters with several values, shows them as chips and removes them one by one', async () => {
    const user = userEvent.setup();
    renderUi(<Section />);
    expect(shown()).toEqual(['Casa', 'Mudanza', 'Viaje']);
    await user.click(openButton());
    const dialog = screen.getByRole('dialog', { name: 'Filtrar y organizar ahorro' });
    expect(within(dialog).getAllByRole('combobox')).toHaveLength(3);
    await user.click(field('Área'));
    await user.click(option('Ocio'));
    await user.click(option('Trabajo'));
    await user.keyboard('{Escape}');
    await user.click(apply());

    expect(shown()).toEqual(['Viaje']);
    expect(openButton('Filtrar y organizar (2): Ahorro')).toBeInTheDocument();
    const chips = screen.getByRole('list', { name: 'Filtros activos' });
    expect(within(chips).getByText('Área: Ocio')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro Área: Ocio' }));
    expect(shown()).toEqual([]);
    expect(screen.getByText('No hay ahorros')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro Área: Trabajo' }));
    expect(shown()).toHaveLength(3);
    expect(openButton()).toHaveFocus();
    expect(screen.queryByRole('list', { name: 'Filtros activos' })).toBeNull();
  });

  it('remembers the grouping and the order on the device, not the filters', async () => {
    const user = userEvent.setup();
    const { unmount } = renderUi(<Section />);
    await user.click(openButton());
    for (const [name, value] of [
      ['Área', 'Hogar'],
      ['Agrupar por', 'Sin grupos'],
      ['Ordenar por', 'Al revés'],
    ] as const) {
      await user.click(field(name));
      await user.click(option(value));
      if (name === 'Área') await user.keyboard('{Escape}');
    }
    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    await user.click(apply());
    expect(shown()).toEqual(['Viaje', 'Mudanza', 'Casa']);
    expect(JSON.parse(localStorage.getItem('kairo.todayOrganize') ?? '')).toEqual({
      savings: { group: 'none', sort: 'last' },
    });
    unmount();
    renderUi(<Section />);
    expect(shown()).toEqual(['Viaje', 'Mudanza', 'Casa']);
    expect(openButton('Filtrar y organizar: Ahorro')).toBeInTheDocument();
  });

  it.each(['{', '[]', '{"savings":3}', '{"savings":{"group":"gone","sort":7}}'])(
    'falls back to the defaults with %s stored',
    (stored) => {
      localStorage.setItem('kairo.todayOrganize', stored);
      renderUi(<Section />);
      expect(shown()).toEqual(['Casa', 'Mudanza', 'Viaje']);
      expect(screen.getByText('Hogar')).toBeInTheDocument();
    },
  );

  it('has no button with one item, unless a filter is on', async () => {
    const user = userEvent.setup();
    const { rerender } = renderUi(<Section items={plans.slice(0, 1)} />);
    expect(screen.queryByRole('button', { name: /^Filtrar/ })).toBeNull();
    rerender(<Section />);
    await user.click(openButton());
    await user.click(field('Área'));
    await user.click(option('Ocio'));
    await user.keyboard('{Escape}');
    await user.click(apply());
    rerender(<Section items={plans.slice(0, 1)} />);
    expect(openButton('Filtrar y organizar (1): Ahorro')).toBeInTheDocument();
  });
});
