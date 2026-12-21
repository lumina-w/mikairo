import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BarList, type BarListProps } from '@/components/organisms/bar-list';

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
  it('names a data table with the same data and hides the drawing', () => {
    const { container } = render(<BarList {...base} />);
    const table = screen.getByRole('table', { name: 'Compliance by branch' });
    expect(table).toHaveClass('sr-only');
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

  it('shows the alert icon only at risk', () => {
    render(<BarList {...base} />);
    expect(rowOf('Study').querySelector('svg')).toBeInTheDocument();
    expect(rowOf('Sport').querySelector('svg')).not.toBeInTheDocument();
  });

  it('takes the product tone over the percentage', () => {
    render(<BarList {...base} items={[{ id: 'a', label: 'Mind', value: 92, tone: 'warning' }]} />);
    expect(rowOf('Mind')).toHaveAttribute('data-tone', 'warning');
    expect(rowOf('Mind').querySelector('svg')).toBeInTheDocument();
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
});
