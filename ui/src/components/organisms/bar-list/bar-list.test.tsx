import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarList, type BarListProps } from '@/components/organisms/bar-list';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const base: BarListProps = {
  label: 'Compliance by branch',
  locale: 'en-US',
  nameHeader: 'Branch',
  valueHeader: 'Compliance',
  items: [
    { id: 'health', label: 'Health', value: 100, color: 'teal' },
    { id: 'sport', label: 'Sport', value: 86, level: 1 },
    { id: 'study', label: 'Study', value: 42, level: 2 },
  ],
};

const rowOf = (name: string) => screen.getByText(name, { selector: 'li span' }).closest('li')!;

describe('BarList', () => {
  it('names a data table with the same data and hides the drawing (WCAG 1.1.1, 1.3.1)', () => {
    const { container } = render(<BarList {...base} />);
    const table = screen.getByRole('table', { name: 'Compliance by branch' });
    expect(table.parentElement).toHaveClass('sr-only');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Branch', 'Compliance']);
    expect(within(table).getByRole('rowheader', { name: 'Sport' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '86%' })).toBeInTheDocument();
    expect(container.querySelector('ul')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('picks the fill from the percentage', () => {
    render(<BarList {...base} />);
    expect(rowOf('Health')).toHaveAttribute('data-tone', 'achievement');
    expect(rowOf('Sport')).toHaveAttribute('data-tone', 'success');
    expect(rowOf('Study')).toHaveAttribute('data-tone', 'warning');
    expect(rowOf('Sport').querySelector('[data-part="fill"]')).toHaveStyle({ width: '86%' });
  });

  it('adds the figure and the alert icon to the colour of a row at risk (WCAG 1.4.1)', () => {
    render(<BarList {...base} />);
    expect(rowOf('Study').querySelector('svg')).toBeInTheDocument();
    expect(rowOf('Study')).toHaveTextContent('42%');
    expect(rowOf('Sport').querySelector('svg')).not.toBeInTheDocument();
  });

  it('takes the product tone over the percentage', () => {
    render(<BarList {...base} items={[{ id: 'a', label: 'Mind', value: 92, tone: 'warning' }]} />);
    expect(rowOf('Mind')).toHaveAttribute('data-tone', 'warning');
    expect(rowOf('Mind').querySelector('svg')).toBeInTheDocument();
  });

  it('marks the minimum, says it beside the value and in the table, and picks the fill from it (WCAG 1.1.1, 1.4.1)', () => {
    render(
      <BarList
        {...base}
        minimumHeader="Minimum"
        items={[
          { id: 'a', label: 'Monday', value: 94, minimum: 92 },
          { id: 'b', label: 'Tuesday', value: 81, minimum: 90 },
          { id: 'c', label: 'Wednesday', value: 81 },
        ]}
      />,
    );
    expect(rowOf('Monday')).toHaveAttribute('data-tone', 'success');
    expect(rowOf('Tuesday')).toHaveAttribute('data-tone', 'warning');
    expect(rowOf('Wednesday')).toHaveAttribute('data-tone', 'success');
    expect(rowOf('Tuesday').querySelector('[data-part="mark"]')).toHaveStyle({ left: '90%' });
    expect(rowOf('Tuesday')).toHaveTextContent('81% · Minimum 90%');
    expect(rowOf('Wednesday').querySelector('[data-part="mark"]')).not.toBeInTheDocument();
    expect(rowOf('Wednesday')).not.toHaveTextContent('Minimum');
    expect(screen.getByRole('columnheader', { name: 'Minimum' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '90%' })).toBeInTheDocument();
  });

  it('turns the rows below to danger with a cross only when the period is closed (WCAG 1.4.1)', () => {
    const items = [
      { id: 'a', label: 'Monday', value: 94, minimum: 90 },
      { id: 'b', label: 'Tuesday', value: 81, minimum: 90 },
      { id: 'c', label: 'Wednesday', value: 100, minimum: 90 },
    ];
    const { rerender } = render(<BarList {...base} items={items} period="open" />);
    expect(rowOf('Tuesday')).toHaveAttribute('data-tone', 'warning');
    rerender(<BarList {...base} items={items} />);
    expect(rowOf('Tuesday')).toHaveAttribute('data-tone', 'warning');
    rerender(<BarList {...base} items={items} period="closed" />);
    expect(rowOf('Tuesday')).toHaveAttribute('data-tone', 'danger');
    expect(rowOf('Tuesday').querySelector('.lucide-circle-x')).toBeInTheDocument();
    expect(rowOf('Tuesday').querySelector('[data-part="fill"]')).toHaveClass('bg-danger');
    expect(rowOf('Monday')).toHaveAttribute('data-tone', 'success');
    expect(rowOf('Wednesday')).toHaveAttribute('data-tone', 'achievement');
  });

  it('shows the note of a row and reads it in its column (WCAG 1.3.1)', () => {
    render(
      <BarList
        {...base}
        noteHeader="At the target"
        items={[{ id: 'a', label: 'Mind', value: 71, note: '3 of 7 at the target' }]}
      />,
    );
    expect(rowOf('Mind').querySelector('[data-part="note"]')).toHaveTextContent(
      '3 of 7 at the target',
    );
    expect(screen.getByRole('columnheader', { name: 'At the target' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '3 of 7 at the target' })).toBeInTheDocument();
  });

  it('indents rows by level and draws the category dot', () => {
    render(<BarList {...base} />);
    expect(rowOf('Sport')).toHaveClass('ps-4');
    expect(rowOf('Study')).toHaveClass('ps-8');
    expect(rowOf('Health').querySelector('.bg-category-teal')).toBeInTheDocument();
  });

  it('caps the bar at the end of the track and reads bad values as zero', () => {
    render(
      <BarList
        {...base}
        items={[
          { id: 'a', label: 'Over', value: 130 },
          { id: 'b', label: 'Broken', value: Number.NaN },
        ]}
      />,
    );
    expect(rowOf('Over').querySelector('[data-part="fill"]')).toHaveStyle({ width: '100%' });
    expect(screen.getByRole('cell', { name: '130%' })).toBeInTheDocument();
    expect(rowOf('Broken').querySelector('[data-part="fill"]')).toHaveStyle({ width: '0%' });
    expect(screen.getByRole('cell', { name: '0%' })).toBeInTheDocument();
  });

  it('adds the status column with a header', () => {
    render(
      <BarList
        {...base}
        statusHeader="Result"
        items={[{ id: 'a', label: 'Study', value: 42, statusLabel: 'Failed' }]}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'Result' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Failed' })).toBeInTheDocument();
  });

  it('formats the percentages in the locale', () => {
    render(<BarList {...base} locale="de-DE" items={[{ id: 'a', label: 'Sport', value: 86 }]} />);
    expect(screen.getByRole('table').querySelector('td')?.textContent).toMatch(/^86\s%$/);
  });

  it('renders nothing with no items', () => {
    const { container } = render(<BarList {...base} items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps the name and the percentage at 4.5:1 on bg and surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['bg', 'surface'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('hides the data table in a 1 px box that is not the table, so long names never widen the page', () => {
    render(
      <BarList
        {...base}
        items={[{ id: 'a', label: 'Read twenty pages of a book before going to sleep', value: 73 }]}
      />,
    );
    const table = screen.getByRole('table');
    expect(table).not.toHaveClass('sr-only');
    expect(table.parentElement).toHaveClass('sr-only');
  });
});
