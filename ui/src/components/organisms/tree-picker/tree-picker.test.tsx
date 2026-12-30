import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TreePicker, type TreePickerArea } from '@/components/organisms/tree-picker';
import { searchTree } from '@/components/organisms/tree-picker/tree-picker';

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
  it('opens on the areas, named by the legend, with their descriptions (WCAG 1.3.1)', () => {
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

  it('drills from area to category to subcategory, focusing each heading (WCAG 2.4.3)', async () => {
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

  it('lists the factory subcategories first, then the own ones, each with its polarity (WCAG 1.4.1, 4.1.2)', () => {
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

  it('returns the focus to the row that opened the level (WCAG 2.4.3)', async () => {
    render(<TreePicker {...base} defaultPath={{ area: 'health', category: 'food' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Back to categories' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Food/ })).toHaveFocus());
    await userEvent.click(screen.getByRole('button', { name: 'Back to areas' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Health/ })).toHaveFocus());
  });

  describe('in parts', () => {
    const pages = {
      firstPageReason: 'First part',
      lastPageReason: 'Last part',
      name: 'Parts',
      nextLabel: 'Next part',
      pageLabel: (page: number) => `Part ${page}`,
      previousLabel: 'Previous part',
      size: 2,
      status: (page: number, count: number) => `Part ${page} of ${count}`,
    };
    const search = {
      noMatchesLabel: 'None',
      searchClearLabel: 'Clear',
      searchLabel: 'Search the tree',
      searchPlaceholder: 'Water',
    };

    it('splits a long category, opens at the choice and keeps one choice across parts', async () => {
      const onValueChange = vi.fn();
      render(
        <TreePicker
          {...base}
          pages={pages}
          defaultValue="climbing"
          onValueChange={onValueChange}
        />,
      );
      expect(screen.queryByRole('tab')).toBeNull();
      expect(screen.getByRole('status')).toHaveTextContent('Part 2 of 2');
      expect(screen.getByRole('radio', { name: 'Climbing' })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Next part' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      await userEvent.click(screen.getByRole('button', { name: 'Previous part' }));
      await userEvent.click(screen.getByRole('radio', { name: 'Run' }));
      expect(onValueChange).toHaveBeenLastCalledWith('run');
      await userEvent.click(screen.getByRole('button', { name: 'Next part' }));
      expect(screen.getByRole('radio', { name: 'Climbing' })).not.toBeChecked();
    });

    it('shows no parts when the rows fit in one, and as many as the rows need', () => {
      const { rerender } = render(
        <TreePicker {...base} pages={pages} defaultPath={{ area: 'health', category: 'food' }} />,
      );
      expect(screen.queryByRole('navigation')).toBeNull();
      const subcategories = Array.from({ length: 11 }, (_, index) => ({
        id: `s${index}`,
        name: `Sub ${index}`,
        polarity: 'build' as const,
      }));
      rerender(
        <TreePicker
          {...base}
          key="long"
          pages={pages}
          areas={[{ key: 'a', name: 'A', categories: [{ key: 'c', name: 'C', subcategories }] }]}
          defaultPath={{ area: 'a', category: 'c' }}
        />,
      );
      expect(screen.getByRole('status')).toHaveTextContent('Part 1 of 6');
      expect(screen.getAllByRole('radio')).toHaveLength(2);
    });

    it('puts more than four areas in two columns on a wide container', () => {
      const [area] = base.areas;
      if (!area) throw new Error('The tree of the test has no areas');
      const areas = Array.from({ length: 5 }, (_, index) => ({ ...area, key: String(index) }));
      const { rerender } = render(<TreePicker {...base} areas={areas} pages={pages} />);
      expect(screen.getByRole('list')).toHaveClass('@regular:grid-cols-2');
      rerender(<TreePicker {...base} areas={areas.slice(0, 4)} pages={pages} />);
      expect(screen.getByRole('list')).not.toHaveClass('@regular:grid-cols-2');
    });

    it('puts the rows in two columns and Other beside the heading', () => {
      const wide = { ...pages, size: 4, columns: 2 as const };
      const { rerender } = render(
        <TreePicker
          {...base}
          pages={wide}
          defaultPath={{ area: 'health', category: 'movement' }}
        />,
      );
      expect(screen.getByRole('radiogroup')).toHaveClass('@regular:grid-cols-2');
      const heading = screen.getByRole('heading', { name: 'Movement' });
      expect(heading.parentElement?.parentElement).toContainElement(
        screen.getByRole('button', { name: 'Other' }),
      );
      rerender(<TreePicker {...base} key="area" pages={wide} defaultPath={{ area: 'health' }} />);
      expect(screen.getByRole('list')).toHaveClass('@regular:grid-cols-2');
    });

    it('leaves the search field to the areas and moves the focus when a search is cleared', async () => {
      render(<TreePicker {...base} {...search} pages={pages} />);
      const field = screen.getByRole('searchbox', { name: 'Search the tree' });
      await userEvent.type(field, 'run');
      await userEvent.click(screen.getByRole('radio', { name: /Run/ }));
      await userEvent.clear(screen.getByRole('searchbox'));
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Movement' })).toHaveFocus());
      expect(screen.queryByRole('searchbox')).toBeNull();
      expect(screen.getByRole('radio', { name: 'Run' })).toBeChecked();
    });
  });

  it('asks for Other with the open category, and blocks it with a reason (WCAG 4.1.2)', async () => {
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

  it('describes the subcategories with the hint and the error (WCAG 1.3.1, 3.3.1)', () => {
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

  it('opens each level from the keyboard (WCAG 2.1.1)', async () => {
    render(<TreePicker {...base} />);
    screen.getByRole('button', { name: /Health/ }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Health' })).toHaveFocus();
    screen.getByRole('button', { name: /Movement/ }).focus();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('heading', { name: 'Movement' })).toHaveFocus();
  });

  describe('search', () => {
    const tree: TreePickerArea[] = [
      {
        key: 'salud',
        name: 'Salud',
        categories: [
          {
            key: 'alimentacion',
            name: 'Alimentación',
            subcategories: [
              {
                id: 'hidratacion',
                name: 'Hidratación',
                polarity: 'build',
                keywords: ['agua', 'beber'],
              },
              {
                id: 'azucar',
                name: 'Azúcar',
                polarity: 'quit',
                keywords: ['dulces', 'gaseosa', 'beber'],
              },
              { id: 'mio', name: 'Té de la tarde', polarity: 'build', custom: true, keywords: [] },
            ],
          },
        ],
      },
    ];
    const searchable = {
      ...base,
      areas: tree,
      searchLabel: 'Search the tree',
      searchPlaceholder: 'Water',
      searchClearLabel: 'Clear search',
      noMatchesLabel: 'No subcategory matches',
      searchResultsLabel: (count: number) => `${count} found`,
    };

    it('finds by name and by keyword, ignoring case and accents, names first', () => {
      expect(searchTree(tree, 'HIDRATACION').map((m) => m.subcategory.id)).toEqual(['hidratacion']);
      expect(searchTree(tree, 'azucar').map((m) => m.subcategory.id)).toEqual(['azucar']);
      expect(searchTree(tree, 'Agua').map((m) => m.subcategory.id)).toEqual(['hidratacion']);
      expect(searchTree(tree, 'te').map((m) => m.subcategory.id)).toEqual(['mio']);
      expect(searchTree(tree, 'beber').map((m) => m.subcategory.id)).toEqual([
        'hidratacion',
        'azucar',
      ]);
      expect(searchTree(tree, 'beber dulce').map((m) => m.subcategory.id)).toEqual(['azucar']);
      expect(searchTree(tree, '   ')).toEqual([]);
    });

    it('lists the matches as radios with their area and category, and chooses one', async () => {
      const onValueChange = vi.fn();
      render(<TreePicker {...searchable} onValueChange={onValueChange} />);
      await userEvent.type(screen.getByRole('searchbox', { name: 'Search the tree' }), 'agua');
      const group = screen.getByRole('radiogroup', { name: 'Where does this habit belong?' });
      const radio = within(group).getByRole('radio', { name: /Hidratación/ });
      expect(within(group).getByText('Salud · Alimentación')).toBeInTheDocument();
      expect(screen.getByText('1 found')).toBeInTheDocument();
      await userEvent.click(radio);
      expect(onValueChange).toHaveBeenCalledWith('hidratacion');
      await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
      expect(screen.getByRole('heading', { name: 'Alimentación' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /Hidratación/ })).toBeChecked();
    });

    it('says when nothing matches, and when the tree is empty', () => {
      const { unmount } = render(<TreePicker {...searchable} defaultQuery="piano" />);
      expect(screen.getByText('No subcategory matches')).toBeInTheDocument();
      expect(screen.queryByRole('radio')).toBeNull();
      unmount();
      render(<TreePicker {...searchable} areas={[]} emptyLabel="No areas yet" />);
      expect(screen.getByText('No areas yet')).toBeInTheDocument();
      expect(screen.queryByRole('searchbox')).toBeNull();
    });

    it('has no search field without searchLabel', () => {
      render(<TreePicker {...base} />);
      expect(screen.queryByRole('searchbox')).toBeNull();
    });
  });
});
