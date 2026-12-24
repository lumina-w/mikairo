import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MonthDayPicker } from '@/components/molecules/month-day-picker';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('MonthDayPicker', () => {
  it('renders on the server as a named group of 31 toggle buttons', () => {
    const html = renderToStaticMarkup(<MonthDayPicker label="Days of the month" />);
    expect(html.match(/aria-pressed/g)).toHaveLength(31);
    render(<MonthDayPicker label="Days of the month" />);
    const group = screen.getByRole('group', { name: 'Days of the month' });
    expect(group).toHaveClass('grid-cols-[repeat(7,minmax(0,var(--mk-size-control-md)))]');
    expect(screen.getAllByRole('button')).toHaveLength(31);
  });

  it('names each day by its number in the locale', () => {
    render(<MonthDayPicker label="Días del mes" locale="ar-EG" />);
    expect(screen.getAllByRole('button')[0]).toHaveTextContent('١');
  });

  it('toggles each day on its own, says it with aria-pressed and reports the days in order (WCAG 4.1.2)', async () => {
    const onValueChange = vi.fn();
    render(
      <MonthDayPicker label="Days" locale="en" defaultValue={[15]} onValueChange={onValueChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: '31' }));
    expect(onValueChange).toHaveBeenLastCalledWith([15, 31]);
    await userEvent.click(screen.getByRole('button', { name: '1' }));
    expect(onValueChange).toHaveBeenLastCalledWith([1, 15, 31]);
    await userEvent.click(screen.getByRole('button', { name: '15' }));
    expect(onValueChange).toHaveBeenLastCalledWith([1, 31]);
    expect(screen.getByRole('button', { name: '15' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '31' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('is reached with Tab and pressed with Enter and Space (WCAG 2.1.1)', async () => {
    const onValueChange = vi.fn();
    render(<MonthDayPicker label="Days" locale="en" onValueChange={onValueChange} />);
    await userEvent.tab();
    expect(screen.getByRole('button', { name: '1' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith([1, 2]);
  });

  it('follows value when controlled', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <MonthDayPicker label="Days" locale="en" value={[5]} onValueChange={onValueChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: '6' }));
    expect(onValueChange).toHaveBeenCalledWith([5, 6]);
    expect(screen.getByRole('button', { name: '6' })).toHaveAttribute('aria-pressed', 'false');
    rerender(<MonthDayPicker label="Days" locale="en" value={[5, 6]} />);
    expect(screen.getByRole('button', { name: '6' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('hides the label on screen and keeps it as the name of the group', () => {
    render(<MonthDayPicker label="Days of the month" labelHidden />);
    expect(screen.getByRole('group', { name: 'Days of the month' })).toBeInTheDocument();
  });

  it('describes the group with its hint and its error, and announces the error (WCAG 1.3.1, 4.1.3)', () => {
    render(
      <MonthDayPicker
        label="Days"
        hint="Months without day 31 use their last day."
        error="Pick at least one day"
      />,
    );
    expect(screen.getByRole('group', { name: 'Days' })).toHaveAccessibleDescription(
      'Months without day 31 use their last day. Pick at least one day',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Pick at least one day');
  });

  it('draws circles up to 44 px, filled when pressed and outlined when not (WCAG 2.5.8)', () => {
    render(<MonthDayPicker label="Days" locale="en" defaultValue={[1]} />);
    expect(screen.getByRole('button', { name: '1' })).toHaveClass(
      'max-w-(--mk-size-control-md)',
      'rounded-full',
      'bg-action',
    );
    expect(screen.getByRole('button', { name: '2' })).toHaveClass(
      'border-border-control',
      'bg-surface',
    );
  });

  it('outlines a day that is not pressed at 3:1 at least, in light and dark (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      expect(
        contrastRatio(color['border-control'], color.surface),
        `border-control on surface in ${mode}`,
      ).toBeGreaterThanOrEqual(3);
      expect(
        contrastRatio(color.action, color.surface),
        `action on surface in ${mode}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it('shows the focus outline around the day the keyboard reaches (WCAG 2.4.7)', async () => {
    render(<MonthDayPicker label="Days" locale="en" />);
    await userEvent.tab();
    const day = screen.getByRole('button', { name: '1' });
    expect(day).toHaveFocus();
    expect(day).toHaveClass('focus-visible:outline-action', 'focus-visible:outline-solid');
  });
});
