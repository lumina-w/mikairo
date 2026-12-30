import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayLogSheet } from '@/features/today/today-log-sheet';
import { newLog, type Today, type TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { db, wipeLocalData } from '@/shared/offline/db';
import { renderUi } from '@/test/render';

const DAY = '2026-11-09';
const base = example<Today>('getToday').habits[0]!;
const guitar: TodayHabit = {
  ...base,
  habit: {
    ...base.habit,
    title: 'Tocar guitarra',
    unit: 'minutes',
    repeatable: true,
    serving: null,
    moments: null,
  },
  period: { ...base.period, minimum: 10, target: 20 },
  today: { ...base.today, total_value: 10, logs_count: 1 },
};
const morning = newLog(guitar.habit.id, DAY, {
  value: 10,
  source: 'stopwatch',
  note: 'Escalas',
  client_created_at: '2026-11-09T12:40:00Z',
});

const open = (item = guitar) => {
  const onSave = vi.fn();
  const onDelete = vi.fn();
  const view = renderUi(
    <TodayLogSheet
      item={item}
      day={DAY}
      today={DAY}
      timeZone="America/Bogota"
      onClose={vi.fn()}
      onSave={onSave}
      onDelete={onDelete}
    />,
  );
  return { ...view, onSave, onDelete };
};

beforeEach(async () => {
  await wipeLocalData();
  await db.habit_logs.put(morning);
});

describe('TodayLogSheet (flow 08, R3)', () => {
  it('shows what the day has and how it ends, and saves a new log', async () => {
    const { user, onSave } = open();
    const list = await screen.findByRole('region', { name: /^Registros de hoy: 10/ });
    expect(within(list).getByText(/7:40/)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /^Cantidad/ }), '10');
    expect(screen.getByText(/^Con este: 20/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSave).toHaveBeenCalledWith(guitar, expect.objectContaining({ value: 10 }));
  });

  it('edits one of the logs from its own values', async () => {
    const { user, onSave } = open();
    await user.click(await screen.findByRole('button', { name: /^Opciones del registro/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar registro: Tocar guitarra' });
    const amount = within(dialog).getByRole('textbox', { name: /^Cantidad/ });
    expect(amount).toHaveValue('10');
    expect(within(dialog).getByDisplayValue('Escalas')).toBeInTheDocument();
    await user.clear(amount);
    await user.type(amount, '15');
    expect(within(dialog).getByText(/^El día quedaría en 15/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(onSave).toHaveBeenCalledWith(
      guitar,
      expect.objectContaining({ value: 15 }),
      expect.objectContaining({ id: morning.id }),
    );
  });

  it('deletes one of the logs', async () => {
    const { user, onDelete } = open();
    await user.click(await screen.findByRole('button', { name: /^Opciones del registro/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
    expect(onDelete).toHaveBeenCalledWith(guitar, expect.objectContaining({ id: morning.id }));
  });

  it('keeps one answer for a yes or no habit', () => {
    open({ ...guitar, habit: { ...guitar.habit, unit: 'yes_no', repeatable: false } });
    expect(screen.queryByText(/^Registros de hoy/)).not.toBeInTheDocument();
  });
});
