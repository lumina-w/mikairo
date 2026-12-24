import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LoadMore } from '@/components/molecules/load-more';

const base: ComponentProps<typeof LoadMore> = {
  hasMore: true,
  label: 'Load more habits',
  loadingReason: 'Loading more habits',
  onLoadMore: () => {},
  status: '20 of 54 habits',
};

describe('LoadMore', () => {
  it('says how much shows in a polite status and loads the next page (WCAG 4.1.3)', async () => {
    const onLoadMore = vi.fn();
    render(<LoadMore {...base} onLoadMore={onLoadMore} />);
    expect(screen.getByRole('status')).toHaveTextContent('20 of 54 habits');
    await userEvent.click(screen.getByRole('button', { name: 'Load more habits' }));
    expect(onLoadMore).toHaveBeenCalledOnce();
  });

  it('loads in place, named and busy, and ignores clicks while it loads (WCAG 4.1.2)', async () => {
    const onLoadMore = vi.fn();
    render(<LoadMore {...base} loading onLoadMore={onLoadMore} />);
    const button = screen.getByRole('button', { name: 'Load more habits' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('shows only the status once every page is in', () => {
    render(<LoadMore {...base} hasMore={false} status="All 54 habits" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('All 54 habits');
  });

  it('moves the focus to the status when the last page removes the focused button (WCAG 2.4.3)', async () => {
    const { rerender } = render(<LoadMore {...base} />);
    await userEvent.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    rerender(<LoadMore {...base} hasMore={false} status="All 54 habits" />);
    expect(screen.getByRole('status')).toHaveFocus();
  });

  it('keeps the focus where it is when the button was not focused', () => {
    const { rerender } = render(<LoadMore {...base} />);
    rerender(<LoadMore {...base} hasMore={false} />);
    expect(screen.getByRole('status')).not.toHaveFocus();
  });

  it('shows the error of the last page and keeps the button to retry', () => {
    render(<LoadMore {...base} error="We could not load more habits. Try again." />);
    expect(screen.getByText('We could not load more habits. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load more habits' })).toBeInTheDocument();
  });
});
