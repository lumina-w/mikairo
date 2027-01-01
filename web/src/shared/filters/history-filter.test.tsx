import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { HistoryFilter } from '@/shared/filters/history-filter';

type Kind = 'goals' | 'habits';

function renderFilter(initial?: Kind) {
  const onChange = vi.fn();
  function History() {
    const [kind, setKind] = useState<Kind | undefined>(initial);
    return (
      <HistoryFilter<Kind>
        label="Tipo"
        allLabel="Todos"
        options={[
          { value: 'habits', label: 'Hábitos' },
          { value: 'goals', label: 'Metas' },
        ]}
        value={kind}
        onChange={(next) => {
          onChange(next);
          setKind(next);
        }}
      />
    );
  }
  render(<History />);
  return { user: userEvent.setup(), onChange };
}

it('keeps only the last choice and applies it with its button', async () => {
  const { user, onChange } = renderFilter();
  await user.click(screen.getByRole('button', { name: 'Filtrar' }));
  const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
  await user.click(within(dialog).getByRole('combobox', { name: /^Tipo/ }));
  await user.click(await screen.findByRole('option', { name: 'Hábitos' }));
  await user.click(screen.getByRole('option', { name: 'Metas' }));
  expect(onChange).not.toHaveBeenCalled();
  await user.keyboard('{Escape}');
  await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith('goals');
  expect(screen.getByRole('button', { name: 'Filtrar (1)' })).toBeInTheDocument();
});

it('says what is on and takes it off with its chip', async () => {
  const { user, onChange } = renderFilter('habits');
  await user.click(screen.getByRole('button', { name: 'Tipo: Hábitos' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(screen.getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
});
