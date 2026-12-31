import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { YearGrid, type YearGridProps } from '@/components/organisms/year-grid';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

/** The component gives the link its content. */
// eslint-disable-next-line jsx-a11y/anchor-has-content
const linkTo = (href: string) => <a href={href} />;

const props: YearGridProps = {
  caption: 'Objectives of 2027 by quarter',
  labels: {
    empty: 'No checkpoint',
    halfYear: 'Half-year',
    objective: 'Objective',
    states: { locked: 'Pending', missed: 'Missed', open: 'In progress', reached: 'Reached' },
  },
  quarters: ['First', 'Second', 'Third', 'Fourth'].map((name, index) => ({
    label: `${name} quarter`,
    shortLabel: `Q${index + 1}`,
    count: `${index} checkpoints`,
    current: index === 1,
    link: linkTo(`/quarter/${index + 1}`),
  })),
  areas: [
    {
      key: 'money',
      label: 'Money',
      color: 'green',
      summary: '1 objective',
      rows: [
        {
          id: 'fund',
          title: 'Emergency fund',
          note: '25%, expected 30%',
          link: linkTo('/objectives/fund'),
          cells: [
            {
              state: 'reached',
              value: '$500 of $500',
              label: 'Emergency fund, first quarter: $500 of $500, reached',
            },
            { state: 'open', label: 'Emergency fund, second quarter: in progress' },
            null,
            [
              { state: 'locked', label: 'Emergency fund, fourth quarter: pending' },
              { state: 'locked', halfYear: true, label: 'Emergency fund, second half: pending' },
            ],
          ],
        },
      ],
    },
    {
      key: 'leisure',
      label: 'Leisure',
      color: 'orange',
      rows: [
        {
          id: 'coast',
          title: 'Travel to the coast',
          link: linkTo('/objectives/coast'),
          cells: [{ state: 'missed', label: 'Travel to the coast, first quarter: missed' }],
        },
      ],
    },
    { key: 'home', label: 'Home', color: 'blue', rows: [] },
  ],
};

describe('YearGrid', () => {
  it('renders on the server', () => {
    expect(renderToStaticMarkup(<YearGrid {...props} />)).toContain('Emergency fund');
  });

  it('is a named table with a header per quarter, area and objective (WCAG 1.3.1)', () => {
    render(<YearGrid {...props} />);
    const table = screen.getByRole('table', { name: 'Objectives of 2027 by quarter' });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(5);
    expect(within(table).getByRole('rowheader', { name: /^Emergency fund/ })).toHaveAttribute(
      'scope',
      'row',
    );
    expect(within(table).getByRole('rowgroup', { name: 'Money' })).toBeInTheDocument();
    expect(within(table).getByRole('heading', { level: 3, name: /Money/ })).toBeInTheDocument();
  });

  it('reads each cell in full and says its state with an icon and words (WCAG 1.4.1)', () => {
    const { container } = render(<YearGrid {...props} />);
    const row = screen.getByRole('row', { name: /Emergency fund, first quarter/ });
    const cells = within(row).getAllByRole('cell');
    expect(cells.map((cell) => cell.getAttribute('data-state'))).toEqual([
      'reached',
      'open',
      'empty',
      'locked',
    ]);
    expect(cells[0]).toHaveAccessibleName('Emergency fund, first quarter: $500 of $500, reached');
    expect(cells[2]).toHaveAccessibleName('No checkpoint');
    expect(within(row).getByText('Reached')).toBeInTheDocument();
    expect(within(row).getByText('$500 of $500')).toHaveClass('line-clamp-2');
    // Two checkpoints that end in the same quarter both show and are both read.
    expect(cells[3]).toHaveAccessibleName(
      'Emergency fund, fourth quarter: pending. Emergency fund, second half: pending',
    );
    expect(cells[3]).toHaveTextContent('Half-year');
    expect(container.querySelectorAll('td button, td a')).toHaveLength(0);
    // A quarter the row does not send is empty too.
    expect(container.querySelectorAll('[data-area="leisure"] [data-state="empty"]')).toHaveLength(
      3,
    );
  });

  it('lists the quarters with a checkpoint under the title on a phone (WCAG 1.4.10)', () => {
    const { container } = render(<YearGrid {...props} />);
    const row = screen.getByRole('row', { name: /Emergency fund, first quarter/ });
    expect(row).toHaveClass('flex', 'flex-col', '@tablet:table-row');
    const cells = within(row).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('Q1');
    expect(cells[0]).toHaveClass('flex', '@tablet:table-cell');
    expect(cells[2]).toHaveClass('hidden', '@tablet:table-cell');
    expect(container.querySelector('[class*="overflow-x"]')).not.toBeInTheDocument();
  });

  it('opens the objective from its title and the quarter from its heading (WCAG 2.4.4)', () => {
    render(<YearGrid {...props} />);
    expect(screen.getByRole('link', { name: 'Emergency fund' })).toHaveAttribute(
      'href',
      '/objectives/fund',
    );
    expect(screen.getByRole('link', { name: 'Q2, Second quarter' })).toHaveAttribute(
      'href',
      '/quarter/2',
    );
  });

  it('marks only the quarter of today', () => {
    render(<YearGrid {...props} />);
    const current = screen
      .getAllByRole('columnheader')
      .filter((header) => header.getAttribute('aria-current') === 'date');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Q2');
    expect(current[0]).toHaveClass('bg-action-subtle');
  });

  it('opens and closes an area with a button that says its state (WCAG 2.1.1, 4.1.2)', () => {
    const onOpenChange = vi.fn();
    render(<YearGrid {...props} defaultOpenKeys={['money']} onOpenChange={onOpenChange} />);
    const leisure = screen.getByRole('button', { name: 'Leisure' });
    expect(leisure.tagName).toBe('BUTTON');
    expect(leisure).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Travel to the coast')).not.toBeInTheDocument();
    fireEvent.click(leisure);
    expect(leisure).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Travel to the coast')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith('leisure', true);
    fireEvent.click(leisure);
    expect(onOpenChange).toHaveBeenLastCalledWith('leisure', false);
  });

  it('leaves the open areas to the product with openKeys', () => {
    const onOpenChange = vi.fn();
    render(<YearGrid {...props} openKeys={[]} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Money/ }));
    expect(onOpenChange).toHaveBeenCalledWith('money', true);
    expect(screen.queryByText('Emergency fund')).not.toBeInTheDocument();
  });

  it('leaves out an area without objectives', () => {
    render(<YearGrid {...props} />);
    expect(screen.queryByText('Home')).not.toBeInTheDocument();
  });

  it('gives each area and each title a target of 44 px (WCAG 2.5.8)', () => {
    render(<YearGrid {...props} />);
    expect(screen.getByRole('button', { name: /Money/ })).toHaveClass('min-h-tap');
    expect(screen.getByRole('link', { name: 'Emergency fund' })).toHaveClass('min-h-tap');
  });

  it('keeps its words at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [text, background] of [
        ['fg', 'surface'],
        ['fg-muted', 'surface'],
        ['fg-muted', 'surface-sunken'],
        ['success-text', 'surface'],
        ['warning-text', 'surface'],
        ['info-text', 'surface'],
        ['action-text', 'surface'],
        ['action-text', 'action-subtle'],
        ['fg', 'action-subtle'],
      ] as const)
        expect(
          contrastRatio(color[text], color[background]),
          `${text} on ${background} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
