import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  SegmentedControl,
  type SegmentedControlOptions,
} from '@/components/molecules/segmented-control';

const languages: SegmentedControlOptions = [
  { value: 'es', label: 'ES', ariaLabel: 'Español', lang: 'es' },
  { value: 'en', label: 'EN', ariaLabel: 'English', lang: 'en' },
];

const periods: SegmentedControlOptions = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

describe('SegmentedControl', () => {
  it('renders on the server as a named radio group with the default selected (WCAG 1.3.1, 4.1.2)', () => {
    const html = renderToStaticMarkup(
      <SegmentedControl aria-label="Language" defaultValue="es" options={languages} />,
    );
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Language"');
    expect(html.match(/role="radio"/g)).toHaveLength(2);
    expect(html).toContain('aria-checked="true"');
  });

  it('names each option, marks its language and raises the selected one (WCAG 1.4.1, 3.1.2)', () => {
    render(<SegmentedControl aria-label="Language" defaultValue="es" options={languages} />);
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument();
    const spanish = screen.getByRole('radio', { name: 'Español' });
    expect(spanish).toBeChecked();
    expect(spanish).toHaveAttribute('lang', 'es');
    expect(spanish).toHaveAttribute('data-state', 'checked');
    expect(spanish.className).toContain('data-[state=checked]:border-border-control');
    expect(spanish.className).toContain(
      'data-[state=checked]:font-(weight:--mk-font-weight-semibold)',
    );
    expect(screen.getByRole('radio', { name: 'English' })).not.toBeChecked();
  });

  it('keeps one tab stop and moves the selection with the arrow keys (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <>
        <SegmentedControl
          aria-label="Period"
          defaultValue="week"
          options={periods}
          onValueChange={onValueChange}
        />
        <button type="button">After</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Week' })).toHaveFocus();
    // Radix moves focus after the keydown and selects while the key is still down, as in a browser.
    const press = async (name: string) => {
      await user.keyboard('{ArrowRight>}');
      await waitFor(() => expect(screen.getByRole('radio', { name })).toHaveFocus());
      await user.keyboard('{/ArrowRight}');
    };
    await press('Month');
    expect(screen.getByRole('radio', { name: 'Month' })).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('month');
    await press('Year');
    await press('Week');
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('selects on click and follows a controlled value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <SegmentedControl
        aria-label="Period"
        value="week"
        options={periods}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('radio', { name: 'Year' }));
    expect(onValueChange).toHaveBeenCalledWith('year');
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
    rerender(
      <SegmentedControl
        aria-label="Period"
        value="year"
        options={periods}
        onValueChange={onValueChange}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Year' })).toBeChecked();
  });

  it('keeps a 44 px hit area and sizes the track by token (WCAG 2.5.8)', () => {
    render(<SegmentedControl aria-labelledby="label" size="sm" options={periods} />);
    const group = screen.getByRole('radiogroup');
    expect(group).toHaveClass('h-control-sm', 'w-full');
    expect(screen.getByRole('radio', { name: 'Week' })).toHaveClass('min-w-tap', 'before:h-tap');
  });
});
