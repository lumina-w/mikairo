import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import {
  EmptyState,
  type EmptyStateProps,
  type EmptyStateSize,
} from '@/components/molecules/empty-state';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const required: Omit<EmptyStateProps, 'children'> = {
  illustration: 'empty-today',
  title: 'Nothing planned for today',
  action: <Button icon={Plus}>Create a habit</Button>,
};

describe('EmptyState', () => {
  it('renders on the server with its heading, body and action', () => {
    const html = renderToStaticMarkup(
      <EmptyState {...required}>Create your first habit.</EmptyState>,
    );
    expect(html).toContain('<h2');
    expect(html).toContain('Nothing planned for today');
    expect(html).toContain('Create your first habit.');
    expect(html).toContain('Create a habit');
  });

  it('shows a decorative illustration, a heading, the body and the action (WCAG 1.1.1)', () => {
    const { container } = render(<EmptyState {...required}>Create your first habit.</EmptyState>);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.queryByRole('img')).toBeNull();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Nothing planned for today' }),
    ).toBeVisible();
    expect(screen.getByText('Create your first habit.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Create a habit' })).toBeVisible();
  });

  it('takes the heading level from the outline of the page (WCAG 1.3.1)', () => {
    render(
      <EmptyState {...required} headingLevel={3}>
        Create your first habit.
      </EmptyState>,
    );
    expect(
      screen.getByRole('heading', { level: 3, name: 'Nothing planned for today' }),
    ).toBeVisible();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('centres its column', () => {
    const { container } = render(<EmptyState {...required}>Body.</EmptyState>);
    expect(container.firstElementChild).toHaveClass('flex-col', 'items-center', 'text-center');
  });

  it.each<[EmptyStateSize, string, string, string]>([
    ['page', 'size-30', 'text-style-heading-3', 'max-w-(--mk-size-empty-state-body)'],
    ['card', 'size-18', 'text-style-body', 'max-w-(--mk-size-empty-state-body-sm)'],
  ])(
    'sizes the %s empty state: illustration %s, title %s, body %s',
    (size, illustration, title, body) => {
      const { container } = render(
        <EmptyState {...required} size={size}>
          Body.
        </EmptyState>,
      );
      expect(container.firstElementChild).toHaveAttribute('data-size', size);
      expect(container.querySelector('img')).toHaveClass(illustration);
      expect(screen.getByRole('heading')).toHaveClass(title, 'font-display');
      expect(screen.getByText('Body.')).toHaveClass(body, 'text-fg-muted');
    },
  );

  it('is a page empty state by default', () => {
    const { container } = render(<EmptyState {...required}>Body.</EmptyState>);
    expect(container.firstElementChild).toHaveAttribute('data-size', 'page');
  });

  it('shows the secondary action after the primary one', () => {
    render(
      <EmptyState {...required} secondaryAction={<Button variant="ghost">Not now</Button>}>
        Body.
      </EmptyState>,
    );
    const [primary, secondary] = screen.getAllByRole('button');
    expect(primary).toHaveAccessibleName('Create a habit');
    expect(secondary).toHaveAccessibleName('Not now');
  });

  it('shows only the primary action without a secondary one', () => {
    render(<EmptyState {...required}>Body.</EmptyState>);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('reaches the actions with Tab, in order, and runs them with Enter (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    const onSkip = vi.fn();
    render(
      <EmptyState
        {...required}
        action={
          <Button icon={Plus} onClick={onCreate}>
            Create a habit
          </Button>
        }
        secondaryAction={
          <Button variant="ghost" onClick={onSkip}>
            Not now
          </Button>
        }
      >
        Body.
      </EmptyState>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Create a habit' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onCreate).toHaveBeenCalledTimes(1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('keeps the title and the body at 4.5:1 on surface and bg, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        for (const background of ['surface', 'bg'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('leaves its actions at their 44 px size in both sizes (WCAG 2.5.8)', () => {
    for (const size of ['page', 'card'] as const) {
      const { unmount } = render(
        <EmptyState {...required} size={size}>
          Body.
        </EmptyState>,
      );
      expect(screen.getByRole('button', { name: 'Create a habit' })).toHaveClass('h-control-md');
      unmount();
    }
  });

  it('passes the remaining attributes to its root', () => {
    const { container } = render(
      <EmptyState {...required} id="empty-today" className="mt-4">
        Body.
      </EmptyState>,
    );
    expect(container.firstElementChild).toHaveAttribute('id', 'empty-today');
    expect(container.firstElementChild).toHaveClass('mt-4');
  });

  it('requires a drawing, a title, a body and the primary action', () => {
    const { action, illustration, title } = required;
    // Only the types are checked: the elements are created, never rendered.
    expect(
      // @ts-expect-error The primary action is required.
      <EmptyState illustration={illustration} title={title}>
        Body
      </EmptyState>,
    ).toBeTruthy();
    expect(
      // @ts-expect-error The title is required.
      <EmptyState illustration={illustration} action={action}>
        Body
      </EmptyState>,
    ).toBeTruthy();
    // @ts-expect-error The body is required.
    expect(<EmptyState {...required} />).toBeTruthy();
  });
});
