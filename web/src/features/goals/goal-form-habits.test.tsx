import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { HabitsStep } from '@/features/goals/goal-form-steps';

const habits = [
  { id: 'read', title: 'Leer' },
  { id: 'water', title: 'Tomar agua' },
  { id: 'walk', title: 'Caminar después de almorzar' },
];

/** The step with the choices kept, as the goal form does. */
function renderStep(chosen: string[] = [], offered = habits) {
  const onChange = vi.fn();
  function Form() {
    const [value, setValue] = useState(chosen);
    return (
      <HabitsStep
        habits={offered}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Form />);
  return { user: userEvent.setup(), onChange };
}

const field = () => screen.getByRole('combobox', { name: 'Hábitos' });

describe('the habits step of the goal form (flow 13)', () => {
  it('lists every habit it is offered, with no pages', async () => {
    const { user } = renderStep();
    await user.click(field());
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(
      habits.map((habit) => habit.title),
    );
  });

  it('finds a habit without its accents and adds it to the chosen ones', async () => {
    const { user, onChange } = renderStep(['read']);
    await user.type(field(), 'despues');
    await user.click(screen.getByRole('option', { name: /^Caminar/ }));
    expect(onChange).toHaveBeenLastCalledWith(['read', 'walk']);
    expect(
      within(screen.getByRole('list', { name: 'Hábitos elegidos' })).getAllByRole('listitem'),
    ).toHaveLength(2);
  });

  it('removes a chosen habit with its own button', async () => {
    const { user, onChange } = renderStep(['read', 'water']);
    await user.click(screen.getByRole('button', { name: 'Quitar Leer' }));
    expect(onChange).toHaveBeenLastCalledWith(['water']);
  });

  it('says when no habit matches', async () => {
    const { user } = renderStep();
    await user.type(field(), 'zzz');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ningún hábito coincide.');
  });

  it('asks for nothing when the area has no active habit', () => {
    renderStep([], []);
    expect(screen.getByText(/^No tienes hábitos activos de esta área/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
