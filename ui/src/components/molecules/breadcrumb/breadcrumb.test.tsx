import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ComponentProps } from 'react';
import { Breadcrumb } from '@/components/molecules/breadcrumb';

/** Stands in for a router's Link: an anchor that takes its content from the breadcrumb. */
function RouterLink({ children, ...props }: ComponentProps<'a'>) {
  return (
    <a data-router="" {...props}>
      {children}
    </a>
  );
}

describe('Breadcrumb', () => {
  it('is a navigation landmark with an ordered list of steps', () => {
    render(
      <Breadcrumb
        label="Branch of the habit"
        items={[
          { label: 'Health', href: '/habits?area=health' },
          { label: 'Movement', href: '/habits?category=movement' },
          { label: 'Walk', href: '/habits?subcategory=walk' },
        ]}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Branch of the habit' });
    const steps = within(nav).getAllByRole('listitem');
    expect(steps).toHaveLength(3);
    expect(within(nav).getByRole('list').tagName).toBe('OL');
    expect(screen.getByRole('link', { name: 'Movement' })).toHaveAttribute(
      'href',
      '/habits?category=movement',
    );
  });

  it('draws a hidden chevron between steps, never before the first', () => {
    render(
      <Breadcrumb
        label="Trail"
        items={[
          { label: 'A', href: '#a' },
          { label: 'B', href: '#b' },
        ]}
      />,
    );
    const [first, second] = screen.getAllByRole('listitem');
    expect(first?.querySelector('svg')).toBeNull();
    expect(second?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('makes the last step an action link marked as the current page', () => {
    render(
      <Breadcrumb
        label="Goal"
        items={[
          { label: 'Quarter', href: '#q' },
          { label: 'Run a half marathon', href: '#goal', current: true },
        ]}
      />,
    );
    const current = screen.getByRole('link', { name: 'Run a half marathon' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current).toHaveClass('text-action-text');
    expect(screen.getByRole('link', { name: 'Quarter' })).toHaveClass('text-fg-muted');
  });

  it('renders a router link with the step words inside it', () => {
    render(
      <Breadcrumb
        label="Trail"
        items={[{ label: 'Health', link: <RouterLink href="/router/health" /> }]}
      />,
    );
    const link = screen.getByRole('link', { name: 'Health' });
    expect(link).toHaveAttribute('href', '/router/health');
    expect(link).toHaveAttribute('data-router');
  });

  it('renders nothing without steps', () => {
    const { container } = render(<Breadcrumb label="Trail" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
