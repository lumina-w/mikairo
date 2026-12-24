import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ScaleField, type ScaleFieldProps } from '@/components/molecules/scale-field';

const base: ScaleFieldProps = {
  legend: 'How much experience do you have with habits?',
  name: 'experience',
  labels: { minAnchor: 'No experience', maxAnchor: 'A lot of experience' },
  onValueChange: () => {},
};

function Controlled({
  onValueChange,
  value: initial,
}: Pick<Partial<ScaleFieldProps>, 'onValueChange' | 'value'>) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <ScaleField
        {...base}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onValueChange?.(next);
        }}
      />
      <button type="button">After</button>
    </>
  );
}

const group = () =>
  screen.getByRole('radiogroup', { name: 'How much experience do you have with habits?' });

describe('ScaleField', () => {
  it('renders on the server as a radio group of ten tiles', () => {
    const html = renderToStaticMarkup(<ScaleField {...base} />);
    expect(html).toContain('<fieldset');
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(10);
    expect(html).toContain('data-variant="tile"');
  });

  it('names the group by its legend and the end tiles by their number and anchor (WCAG 1.3.1, 2.5.3)', () => {
    render(<ScaleField {...base} labels={{ ...base.labels, valueLabel: (n) => `${n} of 10` }} />);
    expect(group()).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '1 of 10, No experience' })).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: '10 of 10, A lot of experience' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '5 of 10' })).toBeInTheDocument();
  });

  it('names a middle tile by its number alone without a valueLabel', () => {
    render(<ScaleField {...base} />);
    expect(screen.getByRole('radio', { name: '1, No experience' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '7' })).toBeInTheDocument();
  });

  it('hides the visible anchors from assistive technology', () => {
    const { container } = render(<ScaleField {...base} />);
    expect(container.querySelector('[data-part="anchors"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('selects on click and reports a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);
    await user.click(screen.getByRole('radio', { name: '7' }));
    expect(onValueChange).toHaveBeenLastCalledWith(7);
    expect(screen.getByRole('radio', { name: '7' })).toBeChecked();
  });

  it('keeps one tab stop, moves with the arrows and jumps to the ends with Home and End (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled value={4} onValueChange={onValueChange} />);
    await user.tab();
    expect(screen.getByRole('radio', { name: '4' })).toHaveFocus();
    // Radix moves focus after the keydown and selects while the key is still down, as in a browser.
    const press = async (key: string, name: string) => {
      await user.keyboard(`{${key}>}`);
      await waitFor(() => expect(screen.getByRole('radio', { name })).toHaveFocus());
      await user.keyboard(`{/${key}}`);
    };
    await press('ArrowDown', '5');
    expect(onValueChange).toHaveBeenLastCalledWith(5);
    await press('End', '10, A lot of experience');
    expect(onValueChange).toHaveBeenLastCalledWith(10);
    expect(screen.getByRole('radio', { name: '10, A lot of experience' })).toBeChecked();
    await press('Home', '1, No experience');
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    expect(screen.getByRole('radio', { name: '1, No experience' })).toBeChecked();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  it('describes the group with the hint then the error, marks it invalid and required (WCAG 3.3.1)', () => {
    render(<ScaleField {...base} required hint="No right answer" error="Choose a number" />);
    expect(group()).toHaveAttribute('aria-invalid', 'true');
    expect(group()).toHaveAttribute('aria-required', 'true');
    expect(group()).toHaveAccessibleDescription('No right answer Choose a number');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a number');
  });

  it('shows no error and no invalid state without an error', () => {
    render(<ScaleField {...base} />);
    expect(group()).not.toHaveAttribute('aria-invalid');
    expect(group()).not.toHaveAttribute('aria-describedby');
  });

  it('keeps every tile focusable but inert when disabled, and says why (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <ScaleField
        {...base}
        disabled
        disabledReason="Fixed once your plan is ready"
        onValueChange={onValueChange}
      />,
    );
    for (const tile of screen.getAllByRole('radio')) {
      expect(tile).not.toBeDisabled();
      expect(tile).toHaveAttribute('aria-disabled', 'true');
      expect(tile).toHaveAccessibleDescription('Fixed once your plan is ready');
    }
    await user.click(screen.getByRole('radio', { name: '3' }));
    await user.keyboard('{End}');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps a hidden legend as the name of the group', () => {
    render(<ScaleField {...base} legendHidden />);
    expect(group()).toBeInTheDocument();
    expect(screen.getByText('How much experience do you have with habits?')).toHaveClass('sr-only');
  });

  it('draws the range it is given in the columns it is given', () => {
    render(<ScaleField {...base} min={0} max={4} columns={3} />);
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: '0, No experience' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '4, A lot of experience' }).parentElement).toHaveClass(
      'grid-cols-3',
    );
  });

  it('fills the selected tile and sets its number semibold, not by colour alone (WCAG 1.4.1)', () => {
    render(<ScaleField {...base} value={7} />);
    const seven = screen.getByRole('radio', { name: '7' });
    expect(seven).toHaveAttribute('data-state', 'checked');
    expect(seven).toHaveAttribute('aria-checked', 'true');
    expect(seven.className).toContain(
      'data-[state=checked]:font-(weight:--mk-font-weight-semibold)',
    );
  });

  it('gives every tile a target of at least 44 by 44 px (WCAG 2.5.8)', () => {
    render(<ScaleField {...base} />);
    const tiles = screen.getAllByRole('radio');
    expect(tiles).toHaveLength(10);
    for (const tile of tiles) expect(tile).toHaveClass('min-h-tap', 'min-w-tap');
  });
});
