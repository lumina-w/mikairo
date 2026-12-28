import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TimeChip } from '@/components/molecules/time-chip';

const time = {
  time: '07:50',
  locale: 'es-CO',
  hourCycle: 'h23',
  removeLabel: 'Remove reminder 07:50',
} as const;

describe('TimeChip', () => {
  it('renders on the server with the time and a named remove button', () => {
    const html = renderToStaticMarkup(<TimeChip {...time} onRemove={() => undefined} />);
    expect(html).toContain('aria-label="Remove reminder 07:50"');
    render(<TimeChip {...time} onRemove={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Remove reminder 07:50' })).toBeInTheDocument();
    expect(screen.getByText('07:50')).toBeInTheDocument();
  });

  it('formats an API time with Intl in the locale and the hour cycle', () => {
    const { rerender } = render(
      <TimeChip time="18:05:00" locale="en-US" removeLabel="Remove" onRemove={() => undefined} />,
    );
    const expected = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(Date.UTC(1970, 0, 1, 18, 5));
    expect(screen.getByText(expected)).toBeInTheDocument();
    rerender(
      <TimeChip
        time="18:05"
        locale="en-US"
        hourCycle="h23"
        removeLabel="Remove"
        onRemove={() => undefined}
      />,
    );
    expect(screen.getByText('18:05')).toBeInTheDocument();
  });

  it('shows a time that is not HH:MM as given', () => {
    const { rerender } = render(
      <TimeChip time="Tomorrow" removeLabel="Remove" onRemove={() => undefined} />,
    );
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();
    rerender(<TimeChip time="25:00" removeLabel="Remove" onRemove={() => undefined} />);
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });

  it('calls onRemove from the pointer and the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    render(<TimeChip {...time} onRemove={onRemove} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Remove reminder 07:50' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    await user.click(screen.getByRole('button', { name: 'Remove reminder 07:50' }));
    expect(onRemove).toHaveBeenCalledTimes(3);
  });

  it('hides the icons from assistive technology and swaps the bell for a clock (WCAG 1.1.1)', () => {
    const { container, rerender } = render(<TimeChip {...time} onRemove={() => undefined} />);
    expect(container.querySelector('.lucide-bell')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.lucide-x')).toHaveAttribute('aria-hidden', 'true');
    rerender(<TimeChip {...time} icon="clock" onRemove={() => undefined} />);
    expect(container.querySelector('.lucide-clock')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.lucide-bell')).toBeNull();
    rerender(<TimeChip {...time} icon="none" onRemove={() => undefined} />);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('keeps a 44 px chip and a 44 px hit area around the 32 px remove button (WCAG 2.5.8)', () => {
    const { container } = render(<TimeChip {...time} onRemove={() => undefined} />);
    expect(container.firstElementChild).toHaveClass('h-control-md', 'tabular-nums');
    expect(screen.getByRole('button')).toHaveClass(
      'size-(--mk-size-icon-button-sm)',
      'before:-inset-1.5',
    );
  });

  it('reaches both buttons with Tab and keeps the base focus outline (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TimeChip {...time} onRemove={() => undefined} />
        <TimeChip variant="add" label="Add time" onClick={() => undefined} />
      </>,
    );
    for (const name of ['Remove reminder 07:50', 'Add time']) {
      await user.tab();
      const button = screen.getByRole('button', { name });
      expect(button).toHaveFocus();
      expect(button.className).not.toMatch(/outline-none|outline-0|outline-hidden/);
    }
  });

  it('renders the add chip as a named button that calls onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<TimeChip variant="add" label="Add time" onClick={onClick} />);
    const add = screen.getByRole('button', { name: 'Add time' });
    expect(add).toHaveAttribute('data-variant', 'add');
    expect(add).toHaveClass('border-dashed');
    await user.click(add);
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('keeps a disabled add chip focusable, inert and described by its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <TimeChip
        variant="add"
        label="Add time"
        onClick={onClick}
        disabled
        disabledReason="Up to 10 reminders"
      />,
    );
    const add = screen.getByRole('button', { name: 'Add time' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('Up to 10 reminders');
    await user.tab();
    expect(add).toHaveFocus();
    await user.click(add);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('requires the props of each variant', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error A time chip needs the name of its remove button.
    expect(<TimeChip time="07:50" onRemove={() => undefined} />).toBeTruthy();
    // @ts-expect-error A time chip needs onRemove.
    expect(<TimeChip {...time} />).toBeTruthy();
    // @ts-expect-error The add chip needs its label.
    expect(<TimeChip variant="add" onClick={() => undefined} />).toBeTruthy();
    expect(
      // @ts-expect-error A disabled add chip says why.
      <TimeChip variant="add" label="Add time" onClick={() => undefined} disabled />,
    ).toBeTruthy();
    expect(
      // @ts-expect-error The add chip takes none of the time props.
      <TimeChip variant="add" label="Add" onClick={() => undefined} time="07:50" />,
    ).toBeTruthy();
  });
});
