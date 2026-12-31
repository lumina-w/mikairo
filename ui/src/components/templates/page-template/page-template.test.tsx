import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';
import { Breadcrumb } from '@/components/molecules/breadcrumb';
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

  describe('breadcrumb', () => {
    const trail = (
      <Breadcrumb
        label="Where this page is"
        items={[
          { label: 'Vision', href: '/vision' },
          { label: 'Read 12 books', href: '/vision/1', current: true },
        ]}
      />
    );

    it('stays in the title line, under the description and before the content (WCAG 2.4.3)', () => {
      const { container } = render(
        <PageTemplate title="Read 12 books" description="Leisure" breadcrumb={trail}>
          <p>Content</p>
        </PageTemplate>,
      );
      const header = container.querySelector<HTMLElement>('[data-part="header"]')!;
      const nav = within(header).getByRole('navigation', { name: 'Where this page is' });
      expect(header).toHaveClass('sticky');
      expect(screen.getByText('Leisure').compareDocumentPosition(nav)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(nav.compareDocumentPosition(screen.getByText('Content'))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('stays in sight when the title is hidden (WCAG 2.4.7)', () => {
      render(
        <PageTemplate title="Read 12 books" description="Leisure" hideTitle breadcrumb={trail}>
          x
        </PageTemplate>,
      );
      expect(screen.getByRole('navigation').closest('.sr-only')).toBeNull();
      expect(screen.getByRole('heading', { name: 'Read 12 books' })).toHaveClass('sr-only');
      expect(screen.getByText('Leisure')).toHaveClass('sr-only');
    });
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

  it('keeps the title line in sight, opaque and one layer under the AppHeader', () => {
    const { container } = render(<PageTemplate title="Goals">x</PageTemplate>);
    expect(container.querySelector('[data-part="header"]')).toHaveClass(
      'sticky',
      'bg-bg',
      'z-[calc(var(--mk-z-index-header)-1)]',
    );
  });

  it('leaves a title line that is hidden whole out of the way of the content', () => {
    const { container } = render(
      <PageTemplate title="Today" hideTitle>
        x
      </PageTemplate>,
    );
    expect(container.querySelector('[data-part="header"]')).not.toHaveClass('sticky');
  });

  it('stops the content under the measured title line, so it never hides the focus (WCAG 2.4.11)', () => {
    let measure: () => void = () => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          measure = callback;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(96);
    const { container } = render(<PageTemplate title="Goals">x</PageTemplate>);
    measure();
    const page = container.firstElementChild as HTMLElement;
    expect(page.style.getPropertyValue('--page-header')).toBe('96px');
    expect(page.className).toContain('[&>[data-part=header]~*_*]:scroll-mt-');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('the section menu', () => {
    const sections = (
      <>
        <h2>Summary</h2>
        <h3>By area</h3>
        <div hidden>
          <h2>Other tab</h2>
        </div>
        <h2>
          <button aria-expanded="true">Goals</button>
        </h2>
      </>
    );

    it('lists the section titles in sight and leads to the chosen one', async () => {
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      const user = userEvent.setup();
      render(
        <PageTemplate
          title="Reports"
          sectionMenuLabel="Go to a section"
          actions={<Button icon={Plus}>New</Button>}
        >
          {sections}
        </PageTemplate>,
      );
      const menu = await screen.findByRole('button', { name: 'Go to a section' });
      expect(menu.compareDocumentPosition(screen.getByRole('button', { name: 'New' }))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      await user.click(menu);
      const list = screen.getByRole('dialog', { name: 'Go to a section' });
      expect([...list.querySelectorAll('button')].map((entry) => entry.textContent)).toEqual([
        'Summary',
        'By area',
        'Goals',
      ]);
      await user.click(within(list).getByRole('button', { name: 'By area' }));
      await waitFor(() => expect(screen.getByRole('heading', { name: 'By area' })).toHaveFocus());
      expect(scroll).toHaveBeenCalled();
      await user.click(menu);
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Goals' }));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Goals', expanded: true })).toHaveFocus(),
      );
    });

    it('follows the content and leaves with fewer than two sections', async () => {
      const page = (children: ReactNode) => (
        <PageTemplate title="Reports" sectionMenuLabel="Go to a section">
          {children}
        </PageTemplate>
      );
      const { rerender } = render(page(<h2>Summary</h2>));
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      rerender(page(sections));
      expect(await screen.findByRole('button', { name: 'Go to a section' })).toBeInTheDocument();
      rerender(page(<h2>Summary</h2>));
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Go to a section' })).not.toBeInTheDocument(),
      );
    });

    it("takes the page's own menu in its place", () => {
      render(
        <PageTemplate
          title="Today"
          sectionMenuLabel="Go to a section"
          sectionMenu={<button>Own menu</button>}
        >
          {sections}
        </PageTemplate>,
      );
      expect(screen.getByRole('button', { name: 'Own menu' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Go to a section' })).not.toBeInTheDocument();
    });
  });
});
