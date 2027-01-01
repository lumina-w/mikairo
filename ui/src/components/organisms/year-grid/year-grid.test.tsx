import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    empty: 'Nothing expected',
    objective: 'Objective',
    share: 'Quarter total',
    total: 'Total',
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
          note: 'On pace',
          total: 25,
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
    expect(within(table).getAllByRole('columnheader')).toHaveLength(6);
    expect(within(table).getByRole('rowheader', { name: /^Emergency fund/ })).toHaveAttribute(
      'scope',
      'row',
    );
    expect(within(table).getByRole('rowgroup', { name: 'Money' })).toBeInTheDocument();
    expect(within(table).getByRole('heading', { level: 3, name: /Money/ })).toBeInTheDocument();
  });

  it('names each cell in full, with the mark of its state and its value (WCAG 1.4.1)', () => {
    const { container } = render(<YearGrid {...props} />);
    const row = screen.getByRole('row', { name: /Emergency fund, first quarter/ });
    const cells = within(row).getAllByRole('cell').slice(0, 4);
    expect(cells.map((cell) => cell.getAttribute('data-state'))).toEqual([
      'reached',
      'open',
      'empty',
      'locked',
    ]);
    expect(cells[0]).toHaveAccessibleName('Emergency fund, first quarter: $500 of $500, reached');
    expect(cells[2]).toHaveAccessibleName('Nothing expected');
    expect(within(row).getByText('$500 of $500')).toHaveClass('line-clamp-2');
    // The half-year is told in the detail, not in the table.
    expect(cells[3]).toHaveAccessibleName('Emergency fund, fourth quarter: pending');
    expect(container.querySelectorAll('td button, td a')).toHaveLength(0);
    // A quarter the row does not send is empty too.
    expect(container.querySelectorAll('[data-area="leisure"] [data-state="empty"]')).toHaveLength(
      3,
    );
  });

  it('opens the detail of a cell, whose hint shows on focus (WCAG 1.4.13, 2.1.1)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <YearGrid
        {...props}
        areas={[
          {
            key: 'money',
            label: 'Money',
            color: 'green',
            rows: [
              {
                id: 'fund',
                title: 'Emergency fund',
                link: linkTo('/objectives/fund'),
                cells: [
                  {
                    state: 'open',
                    label: 'Emergency fund, first quarter: in progress',
                    detail: { hint: '$600 of $1,000', onClick },
                  },
                ],
              },
            ],
          },
        ]}
      />,
    );
    const cell = screen.getByRole('button', { name: 'Emergency fund, first quarter: in progress' });
    expect(cell).toHaveAccessibleDescription('$600 of $1,000');
    expect(cell).toHaveClass('min-h-tap');
    while (document.activeElement !== cell) await user.tab();
    const bubble = { selector: '[data-side]' };
    expect(await screen.findByText('$600 of $1,000', bubble)).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('$600 of $1,000', bubble)).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('paints each share by its level and reads why one is blank', () => {
    const open = vi.fn();
    const { container } = render(
      <YearGrid
        {...props}
        locale="en"
        total={25}
        quarters={props.quarters.map((quarter, index) => ({
          ...quarter,
          share: index < 2 ? 100 * index : 'Still to come',
        }))}
        shareInfo={({ area, quarter }) =>
          area === undefined && quarter === 1
            ? { label: 'All areas, second quarter', hint: '1 of 1', onClick: open }
            : undefined
        }
      />,
    );
    const line = container.querySelector<HTMLElement>('[data-part="shares"]');
    if (!line) throw new Error('No line of shares');
    expect(
      [...line.querySelectorAll('[data-level]')].map((item) => [
        item.textContent,
        item.getAttribute('data-level'),
      ]),
    ).toEqual([
      ['0%', '0'],
      ['100%', '4'],
      ['25%', expect.any(String)],
    ]);
    expect(within(line).getAllByText('Still to come')).toHaveLength(2);
    fireEvent.click(within(line).getByRole('button', { name: 'All areas, second quarter, 100%' }));
    expect(open).toHaveBeenCalledOnce();
  });

  it('shows no line of shares and no total without them', () => {
    const { container } = render(
      <YearGrid {...props} labels={{ ...props.labels, total: undefined as never }} />,
    );
    expect(container.querySelector('[data-part="shares"]')).toBeNull();
    expect(screen.getAllByRole('columnheader')).toHaveLength(5);
  });

  it('shows the total of an objective in the last column', () => {
    render(<YearGrid {...props} locale="en" />);
    expect(screen.getByRole('columnheader', { name: 'Total' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('row', { name: /Emergency fund, first quarter/ })).getByText('25%'),
    ).toBeInTheDocument();
  });

  it('opens its help and names its marks in the legend', () => {
    const { container } = render(
      <YearGrid {...props} legend info={{ label: 'How to read it', content: 'Like this' }} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'How to read it' }));
    expect(screen.getByRole('dialog', { name: 'How to read it' })).toHaveTextContent('Like this');
    expect(
      [...container.querySelectorAll('[data-part="legend"] li')].map((item) => item.textContent),
    ).toEqual(
      ['Reached', 'In progress', 'Missed', 'Pending', 'Nothing expected'].map(
        (name) => expect.stringContaining(name) as string,
      ),
    );
  });

  it('opens and closes every area from its title', () => {
    render(
      <YearGrid
        {...props}
        title="Objectives of 2027"
        collapseAllLabel="Collapse all"
        expandAllLabel="Expand all"
      />,
    );
    expect(screen.getByRole('region', { name: 'Objectives of 2027' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(screen.queryByText('Emergency fund')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(screen.getByText('Emergency fund')).toBeInTheDocument();
    expect(screen.getByText('Travel to the coast')).toBeInTheDocument();
  });

  it('scrolls sideways by keyboard inside its card, with the names in place (WCAG 1.4.10, 2.1.1)', () => {
    render(<YearGrid {...props} />);
    const region = screen.getByRole('region', { name: 'Objectives of 2027 by quarter' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveClass('overflow-x-auto');
    expect(screen.getByRole('rowheader', { name: /^Emergency fund/ })).toHaveClass('sticky');
  });

  it('names the link of each quarter and marks the one of today (WCAG 2.4.4)', () => {
    render(<YearGrid {...props} />);
    expect(screen.getByRole('link', { name: 'Q1, First quarter' })).toHaveAttribute(
      'href',
      '/quarter/1',
    );
    const current = screen.getByRole('columnheader', { name: /Second quarter/ });
    expect(current).toHaveAttribute('aria-current', 'date');
    expect(current.querySelector('.bg-action-subtle')).not.toBeNull();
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
    // The button of an area takes its whole cell; a title reaches 12 px over and under its line.
    expect(screen.getByRole('button', { name: 'Money' })).toHaveClass('after:inset-0');
    expect(screen.getByRole('link', { name: 'Emergency fund' })).toHaveClass('before:-inset-y-3');
  });

  it('keeps its words at 4.5:1, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [text, background] of [
        ['fg', 'surface'],
        ['fg-muted', 'surface'],
        ['fg-muted', 'surface-sunken'],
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
