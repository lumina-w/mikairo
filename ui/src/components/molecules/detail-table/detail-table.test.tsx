import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DetailTable, type DetailTableProps } from '@/components/molecules/detail-table';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const props: DetailTableProps = {
  caption: 'The habits of the day by result',
  columns: [
    { id: 'result', header: 'Result', width: 'fit' },
    { id: 'icon', header: 'Icon', align: 'center', lead: true },
    { id: 'habits', header: 'Habits', tone: 'muted' },
  ],
  rows: [
    {
      id: 'met',
      cells: {
        result: 'Goal met',
        icon: '*',
        habits: {
          items: [
            { id: 'read', text: 'Read' },
            { id: 'run', text: 'Run', note: '5 of 7' },
          ],
        },
      },
    },
    { id: 'missed', cells: { result: 'Missed', icon: '-', habits: 'None' } },
  ],
};

describe('DetailTable', () => {
  it('renders on the server as a table', () => {
    const html = renderToStaticMarkup(<DetailTable {...props} />);
    expect(html).toContain('<table');
    expect(html).toContain('Goal met');
  });

  it('is a named table with a header per column and per row (WCAG 1.3.1)', () => {
    render(<DetailTable {...props} />);
    const table = screen.getByRole('table', { name: props.caption });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(['Result', 'Icon', 'Habits']);
    for (const header of headers) expect(header).toHaveAttribute('scope', 'col');
    const rows = within(table).getAllByRole('rowheader');
    expect(rows.map((header) => header.textContent)).toEqual(['Goal met', 'Missed']);
    for (const header of rows) expect(header).toHaveAttribute('scope', 'row');
  });

  it('keeps the order of the columns in the code, also stacked (WCAG 1.3.2)', () => {
    render(<DetailTable {...props} />);
    const row = screen.getByRole('row', { name: /^Missed/ });
    expect([...row.children].map((cell) => cell.textContent)).toEqual(['Missed', '-', 'None']);
  });

  it('lists the names of a cell, each with its note (WCAG 1.3.1)', () => {
    render(<DetailTable {...props} />);
    const row = screen.getByRole('row', { name: /^Goal met/ });
    const items = within(row).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Read', 'Run 5 of 7']);
  });

  it('stacks each row below 480 px of its own width and never scrolls sideways (WCAG 1.4.10)', () => {
    const { container } = render(<DetailTable {...props} />);
    expect(container.firstChild).toHaveClass('@container');
    expect(screen.getByRole('table')).toHaveClass('block', '@regular:table');
    expect(screen.getByRole('row', { name: /^Missed/ })).toHaveClass('grid', '@regular:table-row');
    expect(container.querySelector('[class*="overflow-x-auto"]')).toBeNull();
    // The mark stays beside the other cells of its row.
    const lead = screen.getAllByRole('cell')[0];
    expect(lead).toHaveClass('col-start-1');
    expect(lead?.style.gridRow).toBe('1 / span 2');
  });

  it('shows its caption only when asked, and is named by it either way', () => {
    const { rerender } = render(<DetailTable {...props} />);
    expect(screen.getByText(props.caption)).toHaveClass('sr-only');
    rerender(<DetailTable {...props} showCaption />);
    expect(screen.getByText(props.caption)).not.toHaveClass('sr-only');
    expect(screen.getByRole('table', { name: props.caption })).toBeInTheDocument();
  });

  it('adds the total as a last row of its own', () => {
    render(
      <DetailTable
        {...props}
        size="md"
        total={{ id: 'all', cells: { result: 'All', icon: '', habits: '2' } }}
      />,
    );
    const total = screen.getByRole('rowheader', { name: 'All' });
    expect(total.closest('tfoot')).not.toBeNull();
    expect(screen.getByRole('table')).toHaveAttribute('data-size', 'md');
  });

  it('keeps its texts at 4.5:1 on their backgrounds, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['surface', 'surface-elevated', 'surface-sunken'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
