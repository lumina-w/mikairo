import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { type TodayGroup, TodayGroupedSection } from '@/features/today/today-section';
import { renderUi } from '@/test/render';

const area = (key: string, done: number, total: number): TodayGroup => ({
  key,
  label: key,
  done,
  total,
  subgroups: [{ key: 'all', items: [<li key={key}>{`fila ${key}`}</li>] }],
});
const filter = (key: string) => ({
  key,
  label: key,
  removeLabel: `Quitar ${key}`,
  onRemove: () => undefined,
});

type Props = Partial<Parameters<typeof TodayGroupedSection>[0]>;
const section = (props: Props = {}) => (
  <TodayGroupedSection
    id="tasks"
    day="2026-11-09"
    title="Tareas"
    groups={[area('Salud', 1, 3), area('Ocio', 2, 2)]}
    {...props}
  />
);
const open = () =>
  screen.getAllByRole('button', { expanded: true }).map((button) => button.textContent);
const press = (name: string) => screen.getByRole('button', { name });
const stored = (): unknown => JSON.parse(localStorage.getItem('kairo.todayGroups') ?? '{}');

beforeEach(() => localStorage.removeItem('kairo.todayGroups'));

describe('the groups of a section of Today', () => {
  it('start open with something pending and closed when complete', () => {
    renderUi(section());
    expect(open()).toEqual(['Salud']);
    expect(press('Ocio')).toHaveAccessibleDescription(/^2 de 2/);
    expect(screen.getAllByRole('img', { name: 'Completo' })).toHaveLength(1);
  });

  it('never close by themselves while the person ticks their items', () => {
    const { rerender } = renderUi(section());
    rerender(section({ groups: [area('Salud', 3, 3), area('Ocio', 2, 2)] }));
    expect(open()).toEqual(['Salud']);
    expect(stored()).toEqual({});
  });

  it('take their starting state again on another day', () => {
    const { rerender } = renderUi(section());
    rerender(section({ day: '2026-11-08', groups: [area('Salud', 3, 3), area('Ocio', 0, 2)] }));
    expect(open()).toEqual(['Ocio']);
  });

  it('are remembered on the device by section and group', async () => {
    const { user, unmount } = renderUi(section());
    await user.click(press('Salud'));
    await user.click(press('Ocio'));
    expect(stored()).toEqual({ tasks: { Salud: false, Ocio: true } });
    unmount();
    const again = renderUi(section());
    expect(open()).toEqual(['Ocio']);
    again.unmount();
    renderUi(section({ id: 'savings' }));
    expect(open()).toEqual(['Salud']);
  });

  it('open and close together with one button', async () => {
    const { user } = renderUi(section());
    // Salud is open and Ocio, complete, is closed: the button closes what is open.
    await user.click(press('Colapsar todo'));
    expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
    await user.click(press('Expandir todo'));
    expect(open()).toEqual(['Salud', 'Ocio']);
  });

  it('start closed every day when they are daily, however the person left them', async () => {
    const daily = { ...area('Completados hoy', 2, 2), daily: true };
    const groups = [area('Salud', 1, 3), daily];
    const { user, rerender, unmount } = renderUi(section({ groups }));
    expect(open()).toEqual(['Salud']);
    await user.click(press('Completados hoy'));
    expect(open()).toEqual(['Salud', 'Completados hoy']);
    expect(stored()).toEqual({});
    rerender(section({ groups, day: '2026-11-08' }));
    expect(open()).toEqual(['Salud']);
    unmount();
  });

  it('are all open under a filter, without changing what is remembered', async () => {
    const { user, rerender } = renderUi(section());
    await user.click(press('Salud'));
    const remembered = stored();
    const filtered = (key: string) => section({ showAll: true, filters: [filter(key)] });
    rerender(filtered('a'));
    expect(open()).toEqual(['Salud', 'Ocio']);
    await user.click(press('Ocio'));
    expect(open()).toEqual(['Salud']);
    rerender(filtered('b'));
    expect(open()).toEqual(['Salud', 'Ocio']);
    expect(stored()).toEqual(remembered);
    rerender(section());
    expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
  });

  it('survive a broken memory', () => {
    localStorage.setItem('kairo.todayGroups', '{"tasks":{"Salud":"no"}');
    renderUi(section());
    expect(open()).toEqual(['Salud']);
  });
});
