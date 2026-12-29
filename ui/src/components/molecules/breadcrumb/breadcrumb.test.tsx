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
  it('is a navigation landmark with an ordered list of steps (WCAG 1.3.1)', () => {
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

  it('draws a hidden chevron between steps, never before the first (WCAG 1.1.1)', () => {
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

  it('makes the last step an action link marked as the current page (WCAG 2.4.8)', () => {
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

  it('renders a router link named by the step words inside it (WCAG 4.1.2)', () => {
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

  it('writes a step with no address as plain text, still marked as the current page', () => {
    render(
      <Breadcrumb
        label="Goal"
        items={[
          { label: 'Year', href: '#year' },
          { label: '2027', current: true },
        ]}
      />,
    );
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('2027')).toHaveAttribute('aria-current', 'page');
  });

  it('renders nothing without steps', () => {
    const { container } = render(<Breadcrumb label="Trail" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is the heading of a group, with no landmark, in plain text without addresses (WCAG 1.3.1)', () => {
    render(
      <Breadcrumb headingLevel={3} items={[{ label: 'Health' }, { label: 'Physical health' }]} />,
    );
    expect(
      screen.getByRole('heading', { level: 3, name: 'Health, Physical health' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('links the steps of a group heading and keeps its name (WCAG 2.4.4)', () => {
    render(
      <Breadcrumb
        headingLevel={3}
        items={[
          { label: 'Health', href: '#health' },
          { label: 'Physical health', link: <RouterLink href="/router/physical" /> },
        ]}
      />,
    );
    const heading = screen.getByRole('heading', { level: 3, name: 'Health, Physical health' });
    expect(within(heading).getByRole('link', { name: 'Health' })).toHaveAttribute(
      'href',
      '#health',
    );
    expect(within(heading).getByRole('link', { name: 'Physical health' })).toHaveAttribute(
      'href',
      '/router/physical',
    );
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
