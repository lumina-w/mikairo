import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from '@/components/molecules/pagination';

const base: ComponentProps<typeof Pagination> = {
  firstPageReason: 'This is the first page',
  label: 'Pages of notifications',
  lastPageReason: 'This is the last page',
  nextLabel: 'Next page',
  onPageChange: () => {},
  page: 2,
  pageCount: 5,
  pageLabel: (page) => `Page ${page}`,
  previousLabel: 'Previous page',
  status: 'Page 2 of 5',
};

const numbers = () =>
  within(screen.getByRole('list'))
    .getAllByRole('listitem', { hidden: true })
    .map((item) => item.textContent);

describe('Pagination', () => {
  it('is a named landmark whose current page is marked (WCAG 1.3.1, 4.1.2)', () => {
    render(<Pagination {...base} />);
    const nav = screen.getByRole('navigation', { name: 'Pages of notifications' });
    expect(within(nav).getByRole('button', { current: 'page' })).toHaveAccessibleName('Page 2');
  });

  it('goes to a page, the next and the previous one with the keyboard (WCAG 2.1.1)', async () => {
    const onPageChange = vi.fn();
    render(<Pagination {...base} onPageChange={onPageChange} />);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    screen.getByRole('button', { name: 'Page 4' }).focus();
    await userEvent.keyboard(' ');
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await userEvent.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(onPageChange.mock.calls).toEqual([[1], [4], [3]]);
  });

  it.each([
    [1, 'Previous page', 'This is the first page'],
    [5, 'Next page', 'This is the last page'],
  ])('on page %i the edge stays focusable and says why it stops', async (page, name, reason) => {
    const onPageChange = vi.fn();
    render(<Pagination {...base} page={page} onPageChange={onPageChange} />);
    const edge = screen.getByRole('button', { name });
    expect(edge).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(edge);
    expect(onPageChange).not.toHaveBeenCalled();
    expect(edge).toHaveAccessibleDescription(reason);
  });

  it('keeps seven slots with many pages, the ends always in reach', () => {
    const { rerender } = render(<Pagination {...base} page={1} pageCount={12} />);
    expect(numbers()).toEqual(['1', '2', '3', '4', '5', '…', '12']);
    rerender(<Pagination {...base} page={6} pageCount={12} />);
    expect(numbers()).toEqual(['1', '…', '5', '6', '7', '…', '12']);
    rerender(<Pagination {...base} page={12} pageCount={12} />);
    expect(numbers()).toEqual(['1', '…', '8', '9', '10', '11', '12']);
  });

  it('keeps the focus on the page the person picked (WCAG 2.4.3)', async () => {
    const { rerender } = render(<Pagination {...base} page={1} pageCount={12} />);
    await userEvent.click(screen.getByRole('button', { name: 'Page 5' }));
    rerender(<Pagination {...base} page={5} pageCount={12} />);
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveFocus();
  });

  it('says where the person is in a polite status (WCAG 4.1.3)', () => {
    render(<Pagination {...base} />);
    expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 5');
  });

  it('gives 44 px to every button (WCAG 2.5.8)', () => {
    render(<Pagination {...base} />);
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveClass('size-tap');
  });

  it('renders nothing for a single page', () => {
    const { container } = render(<Pagination {...base} page={1} pageCount={1} />);
    expect(container).toBeEmptyDOMElement();
  });
});
