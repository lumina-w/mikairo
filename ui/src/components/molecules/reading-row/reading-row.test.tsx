import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ReadingRow } from '@/components/molecules/reading-row';

const deleteLabel = (date: string) => `Delete the value of ${date}`;

describe('ReadingRow', () => {
  it('renders on the server with its day in a time element, value and note (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(
      <ReadingRow date="2026-12-14" locale="en-US" value={76} unit="kg" note="After the trip" />,
    );
    expect(html).toContain('dateTime="2026-12-14"');
    expect(html).toContain('Dec 14, 2026');
    expect(html).toContain('76 kg');
    expect(html).toContain('After the trip');
    expect(html).not.toContain('<button');
  });

  it('formats the day as a calendar date, whatever the time zone', () => {
    render(<ReadingRow date="2026-01-01" locale="es-CO" value={3} />);
    expect(screen.getByText(/1 de ene/)).toBeInTheDocument();
  });

  it('takes a date format and a number format', () => {
    render(
      <ReadingRow
        date="2026-12-14"
        locale="en-US"
        dateFormat={{ weekday: 'long', day: 'numeric', month: 'long' }}
        numberFormat={{ style: 'unit', unit: 'percent' }}
        value={45}
      />,
    );
    expect(screen.getByText('Monday, December 14')).toBeInTheDocument();
    expect(screen.getByText('45%')).toBeInTheDocument();
  });

  it('marks the starting value with a pill in words and never offers to delete it (WCAG 1.4.1)', () => {
    const { container } = render(
      <ReadingRow
        date="2026-12-01"
        locale="en-US"
        value={80}
        isStart
        startLabel="Starting value"
      />,
    );
    expect(screen.getByText('Starting value')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('data-start', 'true');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('deletes a reading from a button named with its day, reached with Tab (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <ReadingRow
        date="2026-12-14"
        locale="en-US"
        value={76}
        onDelete={onDelete}
        deleteLabel={deleteLabel}
      />,
    );
    const button = screen.getByRole('button', { name: 'Delete the value of Dec 14, 2026' });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('blocks the delete button with its reason while it stays focusable', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <ReadingRow
        date="2026-12-14"
        locale="en-US"
        value={76}
        onDelete={onDelete}
        deleteLabel={deleteLabel}
        deleteDisabled
        deleteDisabledReason="You are offline"
      />,
    );
    const button = screen.getByRole('button', { name: 'Delete the value of Dec 14, 2026' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(button);
    expect(onDelete).not.toHaveBeenCalled();
    expect(button).toHaveAccessibleDescription('You are offline');
  });

  it('is busy while the reading is deleted (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <ReadingRow
        date="2026-12-14"
        locale="en-US"
        value={76}
        onDelete={onDelete}
        deleteLabel={deleteLabel}
        deleting
        deletingReason="Deleting the value"
      />,
    );
    const button = screen.getByRole('button', { name: 'Delete the value of Dec 14, 2026' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await user.click(button);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('is at least 44 px high and renders as a list item with a divider (WCAG 1.3.1)', () => {
    render(
      <ul>
        <ReadingRow as="li" divider date="2026-12-14" locale="en-US" value={76} />
        <ReadingRow as="li" divider date="2026-12-13" locale="en-US" value={77} />
      </ul>,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveClass('min-h-tap');
    expect(items[1]).toHaveClass('not-first:border-t');
  });

  it('gives the delete button a 44 px target (WCAG 2.5.8)', () => {
    render(
      <ReadingRow
        date="2026-12-14"
        locale="en-US"
        value={76}
        onDelete={() => undefined}
        deleteLabel={deleteLabel}
      />,
    );
    expect(screen.getByRole('button')).toHaveClass('size-tap', 'text-danger-text');
  });
});
