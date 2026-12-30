import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SyncIndicator,
  type SyncIndicatorItem,
  type SyncIndicatorProps,
  type SyncIndicatorState,
} from '@/components/molecules/sync-indicator';

const required: SyncIndicatorProps = {
  label: 'Synced',
  panelTitle: 'Sync',
  emptyLabel: 'Everything is up to date.',
  retryLabel: 'Retry',
};

// The synced state draws its button only on request.
const shown: SyncIndicatorProps = { ...required, showWhenSynced: true };

const items: SyncIndicatorItem[] = [
  { id: 'a', title: 'Water, +250 ml', description: 'Logged at 9:12' },
  { id: 'b', title: 'Stretching, afternoon' },
];

describe('SyncIndicator', () => {
  it('renders on the server as a button named by its label', () => {
    const html = renderToStaticMarkup(<SyncIndicator {...shown} />);
    expect(html).toContain('aria-label="Synced"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('data-state="synced"');
  });

  it('draws nothing when everything is synced, but keeps its live region', () => {
    const { container } = render(<SyncIndicator {...required} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Synced');
  });

  it('keeps the synced button with showWhenSynced, or while records still wait', () => {
    const { rerender } = render(<SyncIndicator {...shown} />);
    expect(screen.getByRole('button', { name: 'Synced' })).toBeInTheDocument();
    rerender(<SyncIndicator {...required} items={items} />);
    expect(screen.getByRole('button', { name: 'Synced' })).toBeInTheDocument();
  });

  it('keeps an open panel until it closes when everything syncs', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <SyncIndicator {...required} state="error" label="Sync error" items={items} />,
    );
    await user.click(screen.getByRole('button', { name: 'Sync error' }));
    rerender(<SyncIndicator {...required} />);
    expect(screen.getByRole('dialog', { name: 'Sync' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows and hides the button as the state changes, with one live region', () => {
    const { rerender } = render(<SyncIndicator {...required} />);
    const status = screen.getByRole('status');
    rerender(<SyncIndicator {...required} state="syncing" label="Syncing" />);
    expect(screen.getByRole('button', { name: 'Syncing' })).toBeInTheDocument();
    rerender(<SyncIndicator {...required} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Synced');
  });

  it('is a 44 px icon button with no visible text by default (WCAG 2.5.8)', () => {
    render(<SyncIndicator {...shown} />);
    const button = screen.getByRole('button', { name: 'Synced' });
    expect(button).toHaveClass('min-h-tap', 'min-w-tap');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(button.textContent).toBe('');
  });

  it.each<[SyncIndicatorState, string, string]>([
    ['synced', 'lucide-cloud-check', 'text-fg-muted'],
    ['syncing', 'lucide-refresh-cw', 'text-info-text'],
    ['pending', 'lucide-cloud-upload', 'text-warning-text'],
    ['offline', 'lucide-cloud-off', 'text-warning-text'],
    ['error', 'lucide-circle-alert', 'text-danger-text'],
  ])('draws the %s state with its own icon and colour', (state, icon, colour) => {
    const { container } = render(
      state === 'offline' ? (
        <SyncIndicator {...shown} state={state} offlineLabel="Offline" />
      ) : (
        <SyncIndicator {...shown} state={state} />
      ),
    );
    expect(container.firstElementChild).toHaveAttribute('data-state', state);
    const button = screen.getByRole('button', { name: 'Synced' });
    expect(button).toHaveClass(colour);
    expect(button.querySelector('svg')).toHaveClass(icon);
  });

  it('gives every state its own icon and says it in words, not by colour alone (WCAG 1.4.1)', () => {
    const icons = new Set<string>();
    for (const state of ['synced', 'syncing', 'pending', 'offline', 'error'] as const) {
      const { unmount } = render(
        state === 'offline' ? (
          <SyncIndicator {...shown} state={state} label={`State ${state}`} offlineLabel="Off" />
        ) : (
          <SyncIndicator {...shown} state={state} label={`State ${state}`} />
        ),
      );
      const icon = screen.getByRole('button', { name: `State ${state}` }).querySelector('svg');
      icons.add(
        icon
          ?.getAttribute('class')
          ?.match(/lucide-[\w-]+/g)
          ?.join(' ') ?? '',
      );
      unmount();
    }
    expect(icons.size).toBe(5);
  });

  it('names the offline button with a label that starts with its visible word (WCAG 2.5.3)', () => {
    render(
      <SyncIndicator
        {...required}
        state="offline"
        offlineLabel="Offline"
        label="Offline, 2 records pending"
        items={items}
      />,
    );
    const button = screen.getByRole('button', { name: 'Offline, 2 records pending' });
    expect(button).toHaveTextContent('Offline2');
    expect(button).toHaveAccessibleName(expect.stringMatching(/^Offline/));
  });

  it('spins the icon only while syncing, with the animation reduced motion turns off (WCAG 2.3.3)', () => {
    const { rerender } = render(<SyncIndicator {...required} state="syncing" />);
    expect(screen.getByRole('button').querySelector('svg')).toHaveClass('animate-sync');
    rerender(<SyncIndicator {...shown} state="synced" />);
    expect(screen.getByRole('button').querySelector('svg')).not.toHaveClass('animate-sync');
    const reduced =
      readFileSync('src/styles/theme.css', 'utf8').split(
        '@media (prefers-reduced-motion: reduce)',
      )[1] ?? '';
    expect(reduced).toMatch(/\.animate-sync,\s*\.animate-loading-bar \{\s*animation: none;/);
  });

  it('shows the label next to the icon with showLabel', () => {
    render(<SyncIndicator {...required} showLabel label="2 records pending" state="pending" />);
    const button = screen.getByRole('button', { name: '2 records pending' });
    expect(button).not.toHaveAttribute('aria-label');
    expect(button).toHaveTextContent('2 records pending');
  });

  it('shows the pending count, formatted for the locale, next to the icon', () => {
    const many = Array.from({ length: 1200 }, (_, index) => ({
      id: String(index),
      title: `Log ${index}`,
    }));
    const { container } = render(
      <SyncIndicator {...required} label="Pending" state="pending" items={many} locale="es-CO" />,
    );
    const count = container.querySelector('[data-part="count"]');
    expect(count).toHaveTextContent(new Intl.NumberFormat('es-CO').format(1200));
    expect(count).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows the offline word and the pending count, with or without showLabel', () => {
    const { container, rerender } = render(
      <SyncIndicator
        {...required}
        state="offline"
        offlineLabel="Sin conexión"
        label="Sin conexión, 1200 pendientes"
        items={Array.from({ length: 1200 }, (_, index) => ({ id: String(index), title: 'Log' }))}
        locale="es-CO"
      />,
    );
    const button = screen.getByRole('button', { name: 'Sin conexión, 1200 pendientes' });
    const count = new Intl.NumberFormat('es-CO').format(1200);
    expect(button).toHaveTextContent(`Sin conexión${count}`);
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent(count);
    rerender(
      <SyncIndicator
        {...required}
        state="offline"
        offlineLabel="Offline"
        label="Offline, 2 records pending"
        items={items}
        showLabel
      />,
    );
    expect(screen.getByRole('button', { name: 'Offline, 2 records pending' })).toHaveTextContent(
      'Offline2',
    );
  });

  it('shows the offline word without a count when nothing waits', () => {
    const { container } = render(
      <SyncIndicator {...required} state="offline" offlineLabel="Offline" label="Offline" />,
    );
    expect(screen.getByRole('button', { name: 'Offline' })).toHaveTextContent('Offline');
    expect(container.querySelector('[data-part="count"]')).toBeNull();
  });

  it('shows no count outside the pending state, nor with the label', () => {
    const { container, rerender } = render(
      <SyncIndicator {...required} state="error" items={items} />,
    );
    expect(container.querySelector('[data-part="count"]')).toBeNull();
    rerender(<SyncIndicator {...required} state="pending" items={items} showLabel />);
    expect(container.querySelector('[data-part="count"]')).toBeNull();
  });

  it('announces each new label politely (WCAG 4.1.3)', () => {
    const { rerender } = render(<SyncIndicator {...required} />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Synced');
    rerender(<SyncIndicator {...required} state="syncing" label="Syncing" />);
    expect(status).toHaveTextContent('Syncing');
  });

  it('opens a panel named by its title with the pending items and Retry (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <SyncIndicator
        {...required}
        state="error"
        label="Sync error"
        description="We could not sync 2 records."
        items={items}
        onRetry={onRetry}
      />,
    );
    const button = screen.getByRole('button', { name: 'Sync error' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    const panel = screen.getByRole('dialog', { name: 'Sync' });
    expect(within(panel).getByText('We could not sync 2 records.')).toBeInTheDocument();
    const rows = within(panel).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Water, +250 ml');
    expect(rows[0]).toHaveTextContent('Logged at 9:12');
    await user.click(within(panel).getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('shows the empty text and no Retry when nothing waits', async () => {
    const user = userEvent.setup();
    render(<SyncIndicator {...shown} />);
    await user.click(screen.getByRole('button', { name: 'Synced' }));
    const panel = screen.getByRole('dialog', { name: 'Sync' });
    expect(within(panel).getByText('Everything is up to date.')).toBeInTheDocument();
    expect(within(panel).queryByRole('list')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it.each<[SyncIndicatorState, boolean, boolean]>([
    ['synced', false, false],
    ['syncing', false, false],
    ['pending', true, true],
    ['offline', false, true],
    ['error', true, true],
  ])('in the %s state offers Retry: %s, and Review: %s', (state, retry, review) => {
    const onReview = vi.fn();
    render(
      state === 'offline' ? (
        <SyncIndicator
          {...required}
          state={state}
          offlineLabel="Offline"
          items={items}
          onReview={onReview}
          reviewLabel="Review"
          open
        />
      ) : (
        <SyncIndicator
          {...required}
          state={state}
          items={items}
          onReview={onReview}
          reviewLabel="Review"
          open
        />
      ),
    );
    expect(screen.queryByRole('button', { name: 'Retry' }) !== null).toBe(retry);
    expect(screen.queryByRole('button', { name: 'Review' }) !== null).toBe(review);
  });

  it('runs onReview from the Review button of the panel', async () => {
    const user = userEvent.setup();
    const onReview = vi.fn();
    render(
      <SyncIndicator
        {...required}
        state="error"
        label="Sync error"
        items={items}
        onReview={onReview}
        reviewLabel="Review"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Sync error' }));
    const review = screen.getByRole('button', { name: 'Review' });
    const retry = screen.getByRole('button', { name: 'Retry' });
    expect(review.compareDocumentPosition(retry)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await user.click(review);
    expect(onReview).toHaveBeenCalledOnce();
  });

  it('leaves Review out without onReview', () => {
    render(<SyncIndicator {...required} state="error" items={items} reviewLabel="Review" open />);
    expect(screen.queryByRole('button', { name: 'Review' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('opens with the keyboard and closes with Escape, back on the button (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<SyncIndicator {...required} state="pending" label="2 pending" items={items} />);
    await user.tab();
    const button = screen.getByRole('button', { name: '2 pending' });
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Sync' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button).toHaveFocus();
  });

  it('follows open when controlled and reports the changes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<SyncIndicator {...shown} open={false} onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole('button', { name: 'Synced' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('requires the label and every text of the panel', () => {
    const { emptyLabel, panelTitle, retryLabel } = required;
    // Only the types are checked: the elements are created, never rendered.
    expect(
      // @ts-expect-error The state in words is required.
      <SyncIndicator panelTitle={panelTitle} emptyLabel={emptyLabel} retryLabel={retryLabel} />,
    ).toBeTruthy();
    expect(
      // @ts-expect-error The label of the Retry button is required.
      <SyncIndicator label="Synced" panelTitle={panelTitle} emptyLabel={emptyLabel} />,
    ).toBeTruthy();
    // @ts-expect-error The offline state needs the word it shows.
    expect(<SyncIndicator {...required} state="offline" />).toBeTruthy();
    // @ts-expect-error The Review button needs its label when it runs an action.
    expect(<SyncIndicator {...required} onReview={() => undefined} />).toBeTruthy();
  });
  it('opens the product screen with onOpen, a plain button with no panel (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<SyncIndicator label="2 pending" state="pending" items={items} onOpen={onOpen} />);
    const button = screen.getByRole('button', { name: '2 pending' });
    expect(button).not.toHaveAttribute('aria-haspopup');
    await user.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('2 pending');
  });

  it('keeps the states of a trigger and hides it when synced (WCAG 1.4.1)', () => {
    const onOpen = vi.fn();
    const { container, rerender } = render(<SyncIndicator label="Synced" onOpen={onOpen} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(
      <SyncIndicator
        label="Offline, 2 records pending"
        offlineLabel="Offline"
        state="offline"
        items={items}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByRole('button', { name: 'Offline, 2 records pending' })).toBeInTheDocument();
    expect(container.querySelector('[data-part="count"]')).toHaveTextContent('2');
  });

  it('takes none of the panel props with onOpen', () => {
    // Only the types are checked: the elements are created, never rendered.
    expect(
      // @ts-expect-error A trigger has no panel title.
      <SyncIndicator label="Synced" onOpen={() => undefined} panelTitle="Sync" />,
    ).toBeTruthy();
  });
});
