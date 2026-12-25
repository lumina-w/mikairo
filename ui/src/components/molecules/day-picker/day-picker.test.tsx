import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';
import {
  DayPicker,
  type DayPickerDayLabels,
  type DayPickerWeekday,
} from '@/components/molecules/day-picker';

const labels: DayPickerDayLabels = [
  { letter: 'L', name: 'Lunes' },
  { letter: 'M', name: 'Martes' },
  { letter: 'X', name: 'Miércoles' },
  { letter: 'J', name: 'Jueves' },
  { letter: 'V', name: 'Viernes' },
  { letter: 'S', name: 'Sábado' },
  { letter: 'D', name: 'Domingo' },
];

// The name is the hidden full day name; the letter beside it is aria-hidden.
const names = () =>
  screen
    .getAllByRole('button')
    .map((button) => button.querySelector('span:not([aria-hidden])')?.textContent ?? null);

describe('DayPicker', () => {
  it('renders on the server as a named group of seven toggle buttons (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<DayPicker label="Días" dayLabels={labels} />);
    expect(html).toContain('>Lunes</span>');
    expect(html).not.toContain('aria-label="Lunes"');
    render(<DayPicker label="Días" dayLabels={labels} defaultValue={[1]} />);
    const group = screen.getByRole('group', { name: 'Días' });
    expect(group).toHaveAttribute('data-selection-mode', 'multiple');
    expect(screen.getAllByRole('button')).toHaveLength(7);
    expect(screen.getByRole('button', { name: 'Lunes' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Martes' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Días')).toBeVisible();
  });

  it('builds the letters and full names with Intl in the locale', () => {
    render(<DayPicker label="Days" locale="en-US" />);
    const long = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' });
    const narrow = new Intl.DateTimeFormat('en-US', { weekday: 'narrow', timeZone: 'UTC' });
    const monday = Date.UTC(2024, 0, 1);
    const first = screen.getAllByRole('button')[0]!;
    expect(first).toHaveAccessibleName(long.format(monday));
    expect(first).toHaveTextContent(narrow.format(monday));
    expect(first.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('uppercases the narrow weekdays a locale gives in lowercase', () => {
    render(<DayPicker label="Días" locale="es-CO" />);
    const letters = screen
      .getAllByRole('button')
      .map((button) => button.querySelector('[aria-hidden]')?.textContent ?? '');
    expect(letters.join('')).toBe(letters.join('').toLocaleUpperCase('es-CO'));
    expect(letters[0]).toBe(
      new Intl.DateTimeFormat('es-CO', { weekday: 'narrow', timeZone: 'UTC' })
        .format(Date.UTC(2024, 0, 1))
        .toLocaleUpperCase('es-CO'),
    );
  });

  it('starts the row on weekStart and keeps the ISO values', () => {
    render(<DayPicker label="Días" dayLabels={labels} weekStart={7} />);
    expect(names()).toEqual([
      'Domingo',
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
    ]);
    expect(screen.getAllByRole('button')[0]).toHaveAttribute('data-value', '7');
  });

  it('toggles each day on its own and reports the days in ISO order', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <DayPicker
        label="Días"
        dayLabels={labels}
        weekStart={7}
        defaultValue={[3]}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Domingo' }));
    expect(onValueChange).toHaveBeenLastCalledWith([3, 7]);
    await user.click(screen.getByRole('button', { name: 'Lunes' }));
    expect(onValueChange).toHaveBeenLastCalledWith([1, 3, 7]);
    await user.click(screen.getByRole('button', { name: 'Miércoles' }));
    expect(onValueChange).toHaveBeenLastCalledWith([1, 7]);
    expect(screen.getByRole('button', { name: 'Miércoles' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('is reached with Tab and pressed with Enter and Space (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<DayPicker label="Días" dayLabels={labels} onValueChange={onValueChange} />);
    await user.tab();
    const monday = screen.getByRole('button', { name: 'Lunes' });
    expect(monday).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(monday).toHaveAttribute('aria-pressed', 'true');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Martes' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith([1, 2]);
  });

  it('is a radio group with one checked day in single mode (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <DayPicker
        label="Día"
        dayLabels={labels}
        selectionMode="single"
        onValueChange={onValueChange}
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Día' });
    expect(group).toHaveAttribute('data-selection-mode', 'single');
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'Martes' }));
    await user.click(screen.getByRole('radio', { name: 'Jueves' }));
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    await user.click(screen.getByRole('radio', { name: 'Jueves' }));
    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Jueves' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Jueves' })).toHaveClass('bg-action');
  });

  it('is one tab stop in single mode and moves the check with the arrow keys', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <DayPicker
          label="Día"
          dayLabels={labels}
          selectionMode="single"
          defaultValue={3}
          onValueChange={onValueChange}
        />
        <button type="button">Después</button>
      </>,
    );
    // Radix moves focus after the keydown and checks while the key is still down, as in a browser.
    const press = async (key: string, name: string) => {
      await user.keyboard(`{${key}>}`);
      await waitFor(() => expect(screen.getByRole('radio', { name })).toHaveFocus());
      await user.keyboard(`{/${key}}`);
    };
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Miércoles' })).toHaveFocus();
    await press('ArrowRight', 'Jueves');
    expect(onValueChange).toHaveBeenLastCalledWith(4);
    await press('ArrowLeft', 'Miércoles');
    await press('ArrowLeft', 'Martes');
    expect(onValueChange).toHaveBeenLastCalledWith(2);
    expect(screen.getByRole('radio', { name: 'Martes' })).toHaveAttribute('aria-checked', 'true');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Después' })).toHaveFocus();
  });

  it('follows value when controlled', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [days, setDays] = useState<DayPickerWeekday[]>([1]);
      return (
        <>
          <DayPicker label="Días" dayLabels={labels} value={days} onValueChange={setDays} />
          <output>{days.join(',')}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Viernes' }));
    expect(screen.getByRole('status')).toHaveTextContent('1,5');
    expect(screen.getByRole('button', { name: 'Viernes' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a controlled value that the product does not change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <DayPicker
        label="Día"
        dayLabels={labels}
        selectionMode="single"
        value={1}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('radio', { name: 'Martes' }));
    expect(onValueChange).toHaveBeenCalledWith(2);
    expect(screen.getByRole('radio', { name: 'Lunes' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Martes' })).toHaveAttribute('aria-checked', 'false');
  });

  it('hides the label on screen and keeps it as the name of the group', () => {
    render(<DayPicker label="Días" labelHidden dayLabels={labels} />);
    expect(screen.getByRole('group', { name: 'Días' })).toBeInTheDocument();
    expect(screen.getByText('Días').className).toMatch(/sr-only/);
  });

  it('describes the group with its error and announces it (WCAG 4.1.3)', () => {
    render(<DayPicker label="Días" dayLabels={labels} error="Elige al menos un día" />);
    expect(screen.getByRole('group', { name: 'Días' })).toHaveAccessibleDescription(
      'Elige al menos un día',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Elige al menos un día');
  });

  it('draws 44 px circles that never shrink below 24 px, filled when pressed and outlined when not (WCAG 2.5.8)', () => {
    render(<DayPicker label="Días" dayLabels={labels} defaultValue={[1]} />);
    const monday = screen.getByRole('button', { name: 'Lunes' });
    const tuesday = screen.getByRole('button', { name: 'Martes' });
    expect(monday).toHaveClass(
      'w-(--mk-size-control-md)',
      'min-w-6',
      'aspect-square',
      'rounded-full',
    );
    expect(monday).toHaveClass('bg-action', 'text-on-action');
    expect(tuesday).toHaveClass('border-border-control', 'bg-surface');
  });

  it('outlines a day that is not pressed at 3:1 against its surface, in light and dark (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      expect(contrastRatio(color['border-control'], color.surface), mode).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(color.action, color.surface), mode).toBeGreaterThanOrEqual(3);
    }
  });

  it('shows the shared focus outline on a day reached with the keyboard (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<DayPicker label="Días" dayLabels={labels} />);
    await user.tab();
    const monday = screen.getByRole('button', { name: 'Lunes' });
    expect(monday).toHaveFocus();
    expect(monday).toHaveClass(
      'focus-visible:outline-action',
      'focus-visible:outline-(length:--mk-border-width-focus)',
      'focus-visible:outline-offset-(--mk-offset-focus)',
    );
  });
});
