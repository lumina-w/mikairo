import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TreePicker, type TreePickerArea } from '@/components/organisms/tree-picker';

const areas: TreePickerArea[] = [
  {
    key: 'health',
    name: 'Health',
    description: 'Body, rest, food and movement.',
    categories: [
      {
        key: 'movement',
        name: 'Movement',
        subcategories: [
          { id: 'climbing', name: 'Climbing', polarity: 'build', custom: true },
          { id: 'walk', name: 'Walk', polarity: 'build' },
          { id: 'run', name: 'Run', polarity: 'build' },
        ],
      },
      {
        key: 'food',
        name: 'Food',
        subcategories: [{ id: 'sugar', name: 'Sugar', polarity: 'quit' }],
      },
    ],
  },
  {
    key: 'mind',
    name: 'Mind',
    categories: [
      {
        key: 'learning',
        name: 'Learning',
        subcategories: [{ id: 'reading', name: 'Reading', polarity: 'build' }],
      },
    ],
  },
];

const base: ComponentProps<typeof TreePicker> = {
  areas,
  labels: {
    backToAreas: 'Back to areas',
    backToCategories: 'Back to categories',
    build: 'Build',
    other: 'Other',
    quit: 'Quit',
  },
  legend: 'Where does this habit belong?',
  onOther: () => {},
};

describe('TreePicker', () => {
  it('opens on the areas, named by the legend, with their descriptions', () => {
    render(<TreePicker {...base} />);
    expect(
      screen.getByRole('group', { name: 'Where does this habit belong?' }),
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Where does this habit belong?' });
    expect(
      within(list)
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toEqual(['HealthBody, rest, food and movement.', 'Mind']);
  });

  it('drills from area to category to subcategory, focusing each heading', async () => {
    const onValueChange = vi.fn();
    render(<TreePicker {...base} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Health/ }));
    expect(screen.getByRole('heading', { name: 'Health' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: /Movement/ }));
    expect(screen.getByRole('heading', { name: 'Movement' })).toHaveFocus();
    await userEvent.click(screen.getByText('Run'));
    expect(onValueChange).toHaveBeenLastCalledWith('run');
    expect(screen.getByRole('radio', { name: 'Run' })).toBeChecked();
  });

  it('lists the factory subcategories first, then the own ones, each with its polarity', () => {
    render(<TreePicker {...base} defaultPath={{ area: 'health', category: 'movement' }} />);
    const group = screen.getByRole('radiogroup', { name: 'Movement' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['walk', 'run', 'climbing']);
    expect(radios[0]).toHaveAccessibleDescription('Build');
  });

  it('opens at the chosen subcategory and shows it on its rows one level up', async () => {
    render(<TreePicker {...base} defaultValue="sugar" />);
    expect(screen.getByRole('radio', { name: 'Sugar' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Sugar' })).toHaveAccessibleDescription('Quit');
    await userEvent.click(screen.getByRole('button', { name: 'Back to categories' }));
    expect(screen.getByRole('button', { name: /Food/ })).toHaveTextContent('FoodSugar');
  });

  it('returns the focus to the row that opened the level', async () => {
    render(<TreePicker {...base} defaultPath={{ area: 'health', category: 'food' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to categories' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Food/ })).toHaveFocus());
    await userEvent.click(screen.getByRole('button', { name: 'Back to areas' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Health/ })).toHaveFocus());
  });

  it('asks for Other with the open category, and blocks it with a reason', async () => {
    const onOther = vi.fn();
    const { rerender } = render(
      <TreePicker
        {...base}
        defaultPath={{ area: 'mind', category: 'learning' }}
        onOther={onOther}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Other' }));
    expect(onOther).toHaveBeenCalledWith('learning');
    rerender(
      <TreePicker
        {...base}
        defaultPath={{ area: 'mind', category: 'learning' }}
        onOther={onOther}
        otherDisabled
        otherDisabledReason="You have 30 subcategories of your own."
      />,
    );
    const other = screen.getByRole('button', { name: 'Other' });
    expect(other).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(other);
    expect(onOther).toHaveBeenCalledTimes(1);
  });

  it('describes the subcategories with the hint and the error', () => {
    render(
      <TreePicker
        {...base}
        defaultPath={{ area: 'health', category: 'food' }}
        error="Choose a subcategory."
        hint="The polarity is fixed."
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Food' });
    expect(group).toHaveAccessibleDescription('The polarity is fixed. Choose a subcategory.');
    expect(group).toHaveAttribute('aria-invalid', 'true');
  });

  it('draws busy skeleton rows in a skeleton region while the tree loads', () => {
    const { container } = render(<TreePicker {...base} loading />);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(base.legend);
    expect(
      container.querySelector('[data-slot="skeleton-region"] [aria-busy="true"]'),
    ).not.toBeNull();
  });
});
