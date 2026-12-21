import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LogRow } from '@/components/molecules/log-row';

describe('LogRow', () => {
  it('shows the amount, the extra unit and a meta line of when, moment and source', () => {
    const { container } = render(
      <LogRow
        extra="3.2 km"
        moment="Evening"
        source="stopwatch"
        sourceLabel="Stopwatch"
        value="42 min"
        when="Mon 8 Dec, 18:05"
      />,
    );
    expect(screen.getByText(/^42 min/)).toHaveTextContent('42 min · 3.2 km');
    expect(screen.getByText('Mon 8 Dec, 18:05 · Evening · Stopwatch')).toBeInTheDocument();
    const row = container.firstElementChild;
    expect(row).toHaveAttribute('data-source', 'stopwatch');
    expect(row?.querySelector('svg')?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('leaves out what it is not given', () => {
    render(<LogRow source="manual" sourceLabel="Typed in" value="Done" when="Today" />);
    expect(screen.getByText('Today · Typed in')).toBeInTheDocument();
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  });

  it('shows the note on up to two lines', () => {
    render(
      <LogRow
        note="Walked to the office."
        source="manual"
        sourceLabel="Typed in"
        value="1"
        when="Today"
      />,
    );
    expect(screen.getByText('Walked to the office.')).toHaveClass('line-clamp-2');
  });

  it('places the actions at the end and renders as a list item in a list', () => {
    render(
      <ul>
        <LogRow
          as="li"
          action={<button type="button">Edit</button>}
          source="manual"
          sourceLabel="Typed in"
          value="1"
          when="Today"
        />
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item.lastElementChild).toContainElement(screen.getByRole('button', { name: 'Edit' }));
  });
});
