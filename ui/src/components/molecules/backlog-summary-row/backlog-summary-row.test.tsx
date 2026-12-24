import { render, screen } from '@testing-library/react';
import { forwardRef, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BacklogSummaryRow } from '@/components/molecules/backlog-summary-row';

const doneLabel = (n: string) => `${n} done`;
const pendingLabel = (n: string) => `${n} pending`;

describe('BacklogSummaryRow', () => {
  it('renders on the server with its title and counts, and no link', () => {
    const html = renderToStaticMarkup(
      <BacklogSummaryRow
        title="Read"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        locale="en-US"
      />,
    );
    expect(html).toContain('<h3');
    expect(html).toContain('4 done');
    expect(html).toContain('6 pending');
    expect(html).not.toContain('<a');
    expect(html).not.toContain('progressbar');
  });

  it('takes another heading level and formats the counts with the locale (WCAG 1.3.1)', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        level={2}
        done={1200}
        pending={3.7}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        locale="de-DE"
      />,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Read' })).toBeInTheDocument();
    expect(screen.getByText('1.200 done')).toBeInTheDocument();
    expect(screen.getByText('3 pending')).toBeInTheDocument();
  });

  it('counts a negative or missing number as zero', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        done={-2}
        pending={Number.NaN}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
      />,
    );
    expect(screen.getByText('0 done')).toBeInTheDocument();
    expect(screen.getByText('0 pending')).toBeInTheDocument();
  });

  it('links to the habit by address, described by its title (WCAG 2.4.4)', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        href="/habits/1?tab=plan"
        linkLabel="Edit"
      />,
    );
    const link = screen.getByRole('link', { name: 'Edit' });
    expect(link).toHaveAttribute('href', '/habits/1?tab=plan');
    expect(link).toHaveAccessibleDescription('Read');
  });

  it('keeps its link 44 px high (WCAG 2.5.8)', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        href="/habits/1?tab=plan"
        linkLabel="Edit"
      />,
    );
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveClass('min-h-tap');
  });

  it("renders the product's router link with the link label in it", () => {
    const RouterLink = forwardRef<HTMLAnchorElement, ComponentProps<'a'> & { to: string }>(
      ({ to, children, ...props }, ref) => (
        <a ref={ref} href={to} data-router="" {...props}>
          {children}
        </a>
      ),
    );
    render(
      <BacklogSummaryRow
        title="Read"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        linkAs={<RouterLink to="/habits/1" />}
        linkLabel="Edit"
      />,
    );
    const link = screen.getByRole('link', { name: 'Edit' });
    expect(link).toHaveAttribute('href', '/habits/1');
    expect(link).toHaveAccessibleDescription('Read');
    expect(link).toHaveAttribute('data-router');
  });

  it('shows a bar of the done items over all the items, named and read in words (WCAG 4.1.2)', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        progress={{ label: 'Backlog of Read', valueText: '4 of 10 items done' }}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Backlog of Read' });
    expect(bar).toHaveAttribute('aria-valuenow', '4');
    expect(bar).toHaveAttribute('aria-valuemax', '10');
    expect(bar).toHaveAttribute('aria-valuetext', '4 of 10 items done');
  });

  it('shows no bar for an empty backlog', () => {
    render(
      <BacklogSummaryRow
        title="Read"
        done={0}
        pending={0}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        progress={{ label: 'Backlog of Read', valueText: 'No items' }}
      />,
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('paints a decorative category dot, says the counts in words and sits in a list (WCAG 1.3.1, 1.4.1)', () => {
    const { container } = render(
      <ul>
        <BacklogSummaryRow
          as="li"
          divider
          color="teal"
          title="Read"
          done={4}
          pending={6}
          doneLabel={doneLabel}
          pendingLabel={pendingLabel}
        />
      </ul>,
    );
    const row = container.querySelector('li');
    expect(row).toHaveClass('not-first:border-t');
    expect(row?.querySelector('.bg-category-teal')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('4 done')).toBeInTheDocument();
    expect(screen.getByText('6 pending')).toBeInTheDocument();
  });
});
