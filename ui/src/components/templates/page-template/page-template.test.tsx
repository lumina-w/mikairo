import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/atoms/button';
import { PageTemplate } from '@/components/templates/page-template';

describe('PageTemplate', () => {
  it('names the page with its only h1 and shows the content under it (WCAG 1.3.1, 2.4.6)', () => {
    render(
      <PageTemplate title="Settings">
        <p>Content</p>
      </PageTemplate>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const heading = screen.getByRole('heading', { level: 1, name: 'Settings' });
    expect(heading.compareDocumentPosition(screen.getByText('Content'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('sets the browser tab text only when given (WCAG 2.4.2)', () => {
    const { rerender } = render(<PageTemplate title="Settings">x</PageTemplate>);
    expect(document.title).not.toBe('Settings · Mi Kairo');
    rerender(
      <PageTemplate title="Settings" documentTitle="Settings · Mi Kairo">
        x
      </PageTemplate>,
    );
    expect(document.title).toBe('Settings · Mi Kairo');
  });

  it('moves the focus to the title only when asked (WCAG 2.4.3)', () => {
    const { unmount } = render(<PageTemplate title="Week">x</PageTemplate>);
    expect(screen.getByRole('heading', { name: 'Week' })).not.toHaveFocus();
    unmount();
    render(
      <PageTemplate title="Week" focusTitle>
        x
      </PageTemplate>,
    );
    expect(screen.getByRole('heading', { name: 'Week' })).toHaveFocus();
  });

  it('hides the title from sight but keeps it for assistive technology (WCAG 2.4.6)', () => {
    const { container } = render(
      <PageTemplate title="Today" hideTitle>
        x
      </PageTemplate>,
    );
    expect(container.querySelector('[data-part="header"]')).toHaveClass('sr-only');
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
  });

  it('adds the description and the actions when given', () => {
    render(
      <PageTemplate
        title="Habits"
        description="Everything you track."
        actions={
          <Button size="sm" icon={Plus}>
            New habit
          </Button>
        }
      >
        x
      </PageTemplate>,
    );
    expect(screen.getByText('Everything you track.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New habit' })).toBeInTheDocument();
  });

  it('shows the empty state after the content, with its button in place of the actions (WCAG 2.4.6)', () => {
    render(
      <PageTemplate
        title="Goals"
        actions={
          <Button size="sm" icon={Plus}>
            New goal
          </Button>
        }
        emptyState={{
          illustration: 'empty-dashboard',
          title: 'No goals yet',
          children: 'Set one goal for the period.',
          action: <Button icon={Plus}>New goal</Button>,
        }}
      >
        <p>Above</p>
      </PageTemplate>,
    );
    const empty = screen.getByRole('heading', { level: 2, name: 'No goals yet' });
    expect(screen.getByText('Above').compareDocumentPosition(empty)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByText('Set one goal for the period.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New goal' })).toHaveLength(1);
  });

  it('takes the hidden title line out of the layout when the empty state replaces the actions', () => {
    const { container } = render(
      <PageTemplate
        title="Today"
        hideTitle
        actions={<Button icon={Plus}>New habit</Button>}
        emptyState={{
          illustration: 'empty-today',
          title: 'No habits yet',
          children: 'Start small.',
          action: <Button icon={Plus}>New habit</Button>,
        }}
      />,
    );
    expect(container.querySelector('[data-part="header"]')).toHaveClass('sr-only');
  });

  it('never stops Tab on the title and reaches the actions first (WCAG 2.4.3)', async () => {
    render(
      <PageTemplate
        title="Goals"
        actions={
          <Button size="sm" icon={Plus}>
            New goal
          </Button>
        }
      >
        <a href="/goals/1">First goal</a>
      </PageTemplate>,
    );
    expect(screen.getByRole('heading', { name: 'Goals' })).toHaveAttribute('tabindex', '-1');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'New goal' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'First goal' })).toHaveFocus();
  });

  it('keeps the actions in sight when the title is hidden (WCAG 2.4.7)', () => {
    const { container } = render(
      <PageTemplate
        title="Goals"
        hideTitle
        actions={
          <Button size="sm" icon={Plus}>
            New goal
          </Button>
        }
      >
        x
      </PageTemplate>,
    );
    const header = container.querySelector('[data-part="header"]');
    expect(header).not.toHaveClass('sr-only');
    expect(screen.getByRole('heading', { name: 'Goals' }).parentElement).toHaveClass('sr-only');
    expect(container.querySelector('[data-part="actions"]')?.closest('.sr-only')).toBeNull();
  });
});
