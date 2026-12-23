import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RefreshCw } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { Banner, type BannerProps, type BannerTone } from '@/components/molecules/banner';

const required: Omit<BannerProps, 'children'> = {
  title: 'Saved',
  action: <Button icon={RefreshCw}>Retry</Button>,
  dismissLabel: 'Dismiss',
};

describe('Banner', () => {
  it('renders on the server as a polite status with its title and body', () => {
    const html = renderToStaticMarkup(<Banner {...required}>It shows on Today.</Banner>);
    expect(html).toContain('role="status"');
    expect(html).toContain('Saved');
    expect(html).toContain('It shows on Today.');
  });

  it('fills its container up to 400 px, shrinks with it, and is never under 128 px high', () => {
    render(<Banner {...required}>It shows on Today.</Banner>);
    expect(screen.getByRole('status')).toHaveClass(
      'w-full',
      'max-w-(--mk-size-banner)',
      'min-w-0',
      'min-h-32',
      'items-start',
    );
  });

  it.each<[BannerTone, string]>([
    ['info', 'status'],
    ['success', 'status'],
    ['warning', 'status'],
    ['error', 'alert'],
  ])('gives the %s tone the %s role and its own icon', (tone, role) => {
    render(
      <Banner {...required} tone={tone}>
        Message
      </Banner>,
    );
    const banner = screen.getByRole(role);
    expect(banner).toHaveAttribute('data-tone', tone);
    expect(banner.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('uses a different icon for each tone, so colour is not the only cue', () => {
    const icons = (['info', 'success', 'warning', 'error'] as const).map((tone) => {
      const { container, unmount } = render(
        <Banner {...required} tone={tone}>
          Message
        </Banner>,
      );
      const icon = container.querySelector('svg')?.getAttribute('class') ?? '';
      unmount();
      return icon.split(' ').find((name) => name.startsWith('lucide-') && name !== 'lucide-icon');
    });
    expect(new Set(icons).size).toBe(4);
  });

  it('renders the action the product passes', () => {
    render(
      <Banner {...required} tone="error" title="Sync failed">
        Try again in a few minutes.
      </Banner>,
    );
    expect(screen.getByRole('alert')).toContainElement(
      screen.getByRole('button', { name: 'Retry' }),
    );
  });

  it('always shows the title, the body, the action and a named close button', () => {
    render(<Banner {...required}>It shows on Today.</Banner>);
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Saved');
    expect(banner).toHaveTextContent('It shows on Today.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeVisible();
  });

  it('fades out when dismissed, then calls onDismiss and renders nothing', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Banner {...required} onDismiss={onDismiss}>
        Early access ends soon.
      </Banner>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByRole('status')).toHaveClass('opacity-0');
    expect(onDismiss).not.toHaveBeenCalled();
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('can be dismissed from the keyboard', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Banner {...required} onDismiss={onDismiss}>
        Early access ends soon.
      </Banner>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('runs its action with Enter', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <Banner
        {...required}
        action={
          <Button icon={RefreshCw} onClick={onRetry}>
            Retry
          </Button>
        }
      >
        Early access ends soon.
      </Banner>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hands the focus to the control before it when the close button leaves at the end', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <Banner {...required}>Early access ends soon.</Banner>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => expect(screen.queryByText('Early access ends soon.')).toBeNull());
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus();
  });

  it('hands the focus to the next control when the close button leaves, and keeps one fade', async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <>
        <Banner {...required} onDismiss={first}>
          Early access ends soon.
        </Banner>
        <button type="button">Next</button>
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    rerender(
      <>
        <Banner {...required} onDismiss={second}>
          Early access ends soon.
        </Banner>
        <button type="button">Next</button>
      </>,
    );
    await waitFor(() => expect(second).toHaveBeenCalledTimes(1));
    expect(first).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });
});
