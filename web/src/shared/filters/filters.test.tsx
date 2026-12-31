import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterChips } from '@/shared/filters/filters';

const filters = [
  {
    id: 'area',
    label: 'Área',
    options: [
      { value: 'health', label: 'Salud' },
      { value: 'money', label: 'Dinero' },
    ],
  },
];

afterEach(() => vi.restoreAllMocks());

it('says whether it only filters or also organizes, and how many are on', () => {
  const { rerender } = render(<FilterButton count={0} onClick={() => {}} />);
  expect(screen.getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
  rerender(<FilterButton organize count={2} section="Tareas" onClick={() => {}} />);
  expect(
    screen.getByRole('button', { name: 'Filtrar y organizar (2): Tareas' }),
  ).toBeInTheDocument();
});

it('is its icon, or how many are on, on a phone', () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  const { rerender } = render(<FilterButton count={0} onClick={() => {}} />);
  expect(screen.getByRole('button', { name: 'Filtrar' })).toHaveTextContent('');
  rerender(<FilterButton count={3} onClick={() => {}} />);
  expect(screen.getByRole('button', { name: 'Filtrar (3)' })).toHaveTextContent(/^3$/);
});

it('takes a value off with its chip and leaves out what is no option', async () => {
  const onChange = vi.fn();
  const value = { area: ['health', 'money', 'gone'] };
  const active = activeFilters(filters, value);
  expect(active.map((item) => item.value)).toEqual(['health', 'money']);
  render(<FilterChips active={active} value={value} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Área: Salud' }));
  expect(onChange).toHaveBeenCalledWith({ area: ['money', 'gone'] });
});
