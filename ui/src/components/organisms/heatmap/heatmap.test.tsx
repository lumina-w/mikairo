import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { type HeatmapDay, Heatmap, heatmapLevel } from '@/components/organisms/heatmap';

// Tuesday 1 Dec 2026 to Monday 14 Dec 2026: two weeks; indexes 5 and 6 are unscheduled.
const days: HeatmapDay[] = Array.from({ length: 14 }, (_, index) => {
  const date = `2026-12-${String(index + 1).padStart(2, '0')}`;
  const weekend = index % 7 >= 5;
  return {
    date,
    due: weekend ? 0 : 2,
    level: weekend ? 0 : ((index % 5) as HeatmapDay['level']),
    met: weekend ? 0 : index % 3,
  };
});

const props = {
  days,
  describe: (day: HeatmapDay) => ({
    date: day.date,
    value: day.due === 0 ? 'Nothing scheduled' : `${day.met} of ${day.due}`,
  }),
  label: 'Last 2 weeks',
  legend: { less: 'Less', more: 'More' },
  tableHeaders: { date: 'Day', value: 'Result' },
};

describe('Heatmap', () => {
  it('names each day and dashes the days with nothing scheduled (WCAG 1.1.1)', () => {
    render(<Heatmap {...props} />);
    expect(screen.getByRole('group', { name: 'Last 2 weeks' })).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(14);
    expect(screen.getByRole('img', { name: '2026-12-02: 1 of 2' })).toHaveAttribute(
      'data-level',
      '1',
    );
    expect(screen.getByRole('img', { name: '2026-12-06: Nothing scheduled' })).toHaveAttribute(
      'data-unscheduled',
    );
  });

  it('pads the first week so each row is one weekday', () => {
    const { container } = render(<Heatmap {...props} weekStart={0} />);
    const grid = container.querySelector('[role="group"]')!;
    // Tuesday 1 Dec follows the empty Sunday and Monday slots.
    expect(grid.children[0]).toHaveAttribute('aria-hidden', 'true');
    expect(grid.children[1]).toHaveAttribute('aria-hidden', 'true');
    expect(grid.children[2]).toHaveAccessibleName('2026-12-01: 0 of 2');
  });

  it('is one tab stop on the last day, and the arrows move a day or a week (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<Heatmap {...props} />);
    await user.tab();
    expect(screen.getByRole('img', { name: '2026-12-14: Nothing scheduled' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('img', { name: /^2026-12-07/ })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('img', { name: /^2026-12-06/ })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('img', { name: /^2026-12-01/ })).toHaveFocus();
  });

  it('shows the tooltip of the focused or hovered day, and Escape hides it (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    const { container } = render(<Heatmap {...props} />);
    fireEvent.pointerEnter(screen.getByRole('img', { name: /^2026-12-02/ }));
    expect(container.querySelector('[data-part="tooltip"]')).toHaveTextContent('2026-12-021 of 2');
    await user.tab();
    expect(container.querySelector('[data-part="tooltip"]')).toHaveTextContent('2026-12-14');
    await user.keyboard('{Escape}');
    expect(container.querySelector('[data-part="tooltip"]')).toBeNull();
  });

  it('repeats every day in a table (WCAG 1.1.1)', () => {
    render(<Heatmap {...props} />);
    const table = screen.getByRole('table', { name: 'Last 2 weeks' });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(14);
    expect(table.parentElement).toHaveClass('sr-only');
    expect(screen.getByRole('rowheader', { name: '2026-12-03' })).toBeInTheDocument();
  });

  it('says each level in words and dashes the unscheduled days, not by colour alone (WCAG 1.4.1)', () => {
    render(<Heatmap {...props} />);
    const unscheduled = screen.getByRole('img', { name: '2026-12-06: Nothing scheduled' });
    expect(unscheduled).toHaveClass('border-dashed');
    expect(unscheduled).not.toHaveAttribute('data-level');
    const met = screen.getByRole('img', { name: '2026-12-02: 1 of 2' });
    expect(met).not.toHaveClass('border-dashed');
    expect(screen.getAllByRole('cell', { name: '1 of 2' }).length).toBeGreaterThan(0);
  });
  it('maps a share of met occurrences to the levels of the API', () => {
    const shares = [null, undefined, 0, 0.1, 0.49, 0.5, 0.74, 0.75, 0.894, 0.896, 1];
    expect(shares.map(heatmapLevel)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});
