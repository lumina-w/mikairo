import { render, screen } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/atoms/button';
import { PageTemplate } from '@/components/templates/page-template';

describe('PageTemplate', () => {
  it('names the page with its only h1 and shows the content under it', () => {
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

  it('sets the browser tab text only when given', () => {
    const { rerender } = render(<PageTemplate title="Settings">x</PageTemplate>);
    expect(document.title).not.toBe('Settings · Mi Kairo');
    rerender(
      <PageTemplate title="Settings" documentTitle="Settings · Mi Kairo">
        x
      </PageTemplate>,
    );
    expect(document.title).toBe('Settings · Mi Kairo');
  });

  it('moves the focus to the title only when asked', () => {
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

  it('hides the title from sight but keeps it for assistive technology', () => {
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
});
