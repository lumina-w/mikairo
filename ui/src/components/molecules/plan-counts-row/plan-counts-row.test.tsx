import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlanCountsRow, type PlanCountsRowProps } from '@/components/molecules/plan-counts-row';

const deepWork: PlanCountsRowProps = {
  title: 'Deep work',
  locale: 'en-US',
  counts: { sessions: 4, planned: 8, done: 6, moved: 2, backlogDone: 3 },
  labels: {
    sessions: 'Sessions',
    planned: 'Planned',
    done: 'Done',
    moved: 'Moved',
    backlogDone: 'Backlog done',
  },
  doneText: (done, planned) => `${done} of ${planned} done`,
};

describe('PlanCountsRow', () => {
  it('renders on the server with its title and counts', () => {
    const html = renderToStaticMarkup(<PlanCountsRow {...deepWork} />);
    expect(html).toContain('Deep work');
    expect(html).toContain('6 of 8 done');
    expect(html).not.toContain('<button');
  });

  it('lists the counts as terms and values (WCAG 1.3.1)', () => {
    const { container } = render(<PlanCountsRow {...deepWork} />);
    const terms = Array.from(container.querySelectorAll('dt'), (term) => term.textContent);
    const values = Array.from(container.querySelectorAll('dd'), (value) => value.textContent);
    expect(terms).toEqual(['Sessions', 'Planned', 'Done', 'Moved', 'Backlog done']);
    expect(values).toEqual(['4', '8', '6', '2', '3']);
  });

  it('formats the counts in the locale', () => {
    render(
      <PlanCountsRow
        {...deepWork}
        locale="es-CO"
        counts={{ ...deepWork.counts, planned: 1200, done: 1100 }}
      />,
    );
    expect(screen.getByText('1.100 of 1.200 done')).toBeInTheDocument();
  });

  it('exposes the items done as a progressbar named by the habit with the value in words (WCAG 4.1.2)', () => {
    render(<PlanCountsRow {...deepWork} />);
    const bar = screen.getByRole('progressbar', { name: 'Deep work' });
    expect(bar).toHaveAttribute('aria-valuenow', '6');
    expect(bar).toHaveAttribute('aria-valuemax', '8');
    expect(bar).toHaveAttribute('aria-valuetext', '6 of 8 done');
    expect(bar).toHaveAttribute('data-tone', 'action');
  });

  it('fills the bar in success once every planned item is done and says it in words (WCAG 1.4.1)', () => {
    render(<PlanCountsRow {...deepWork} counts={{ ...deepWork.counts, done: 8, moved: 0 }} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-tone', 'success');
    expect(screen.getByText('8 of 8 done')).toBeVisible();
  });

  it('leaves the bar and its line out when nothing was planned', () => {
    const { container } = render(
      <PlanCountsRow
        {...deepWork}
        counts={{ sessions: 2, planned: 0, done: 0, moved: 0, backlogDone: 1 }}
      />,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(container.querySelector('[data-part="done"]')).toBeNull();
    expect(screen.getByText('Backlog done')).toBeInTheDocument();
  });

  it('has nothing to focus', () => {
    const { container } = render(<PlanCountsRow {...deepWork} color="indigo" />);
    expect(container.querySelector('a, button, input, [tabindex]')).toBeNull();
    expect(container.querySelector('.bg-category-indigo')).not.toBeNull();
  });

  it('renders as a list item with a divider', () => {
    render(
      <ul>
        <PlanCountsRow {...deepWork} as="li" divider />
        <PlanCountsRow {...deepWork} as="li" divider title="Study" />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveClass('not-first:border-t');
  });
});
