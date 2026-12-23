import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { VolumeField } from '@/components/molecules/volume-field';
import { toMilliliters, volumeUnitFor } from '@/components/molecules/volume-field/volume-field';

const base: ComponentProps<typeof VolumeField> = {
  label: 'Daily target',
  helper: 'How much water completes the day',
  placeholder: '1500',
  labels: { milliliters: 'ml', liters: 'L', unit: 'Unit' },
  errorMessages: {
    valueMissing: 'Fill in this field',
    badInput: 'Enter a number',
    rangeUnderflow: 'Too little',
    rangeOverflow: 'Too much',
  },
  locale: 'en',
};

const field = () => screen.getByRole('textbox', { name: /Daily target/ });

describe('VolumeField', () => {
  it('reads whole litres in L and anything else in ml', () => {
    expect(volumeUnitFor(2000)).toBe('l');
    expect(volumeUnitFor(1500)).toBe('ml');
    expect(volumeUnitFor(500)).toBe('ml');
    expect(volumeUnitFor(null)).toBe('ml');
    expect(toMilliliters(1.5, 'l')).toBe(1500);
    expect(toMilliliters(0.0004, 'l')).toBe(0);
    expect(toMilliliters(250, 'ml')).toBe(250);
    expect(toMilliliters(null, 'l')).toBeNull();
  });

  it('shows 2000 ml as 2 L and 1500 ml as 1500 ml, named by the label and the unit (WCAG 1.3.1)', () => {
    const { unmount } = render(<VolumeField {...base} defaultValue={2000} />);
    expect(field()).toHaveValue('2');
    expect(field()).toHaveAccessibleName('Daily target L');
    unmount();
    render(<VolumeField {...base} defaultValue={1500} />);
    expect(field()).toHaveValue('1500');
    expect(field()).toHaveAccessibleName('Daily target ml');
    expect(field()).toHaveAccessibleDescription('How much water completes the day');
  });

  it('switches the unit from the keyboard, each unit an option with its state (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<VolumeField {...base} defaultValue={1500} />);
    await user.tab();
    expect(field()).toHaveFocus();
    await user.tab();
    const unit = screen.getByRole('button', { name: 'Unit ml' });
    expect(unit).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('option', { name: /ml/ })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByRole('button', { name: 'Unit L' })).toHaveFocus();
    expect(field()).toHaveValue('1.5');
    expect(field()).toHaveAccessibleName('Daily target L');
  });

  it('reports whole millilitres for a volume typed in litres and sends them', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <VolumeField {...base} name="target" defaultValue={2000} onValueChange={onValueChange} />,
    );
    await userEvent.clear(field());
    await userEvent.type(field(), '1.25');
    expect(onValueChange).toHaveBeenLastCalledWith(1250);
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('1250');
  });

  it('rewrites the number when the unit changes, keeping the volume', async () => {
    const onValueChange = vi.fn();
    render(<VolumeField {...base} defaultValue={1500} onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Unit/ }));
    await userEvent.click(screen.getByRole('option', { name: /^L/ }));
    expect(field()).toHaveValue('1.5');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('checks the range in millilitres whatever the unit and says so in text (WCAG 3.3.1)', async () => {
    render(<VolumeField {...base} defaultValue={2000} min={500} max={3000} />);
    await userEvent.clear(field());
    await userEvent.type(field(), '4');
    await userEvent.tab();
    expect(screen.getByText('Too much')).toBeInTheDocument();
  });

  it('follows the value the product owns', () => {
    const { rerender } = render(<VolumeField {...base} value={750} onValueChange={() => {}} />);
    expect(field()).toHaveValue('750');
    rerender(<VolumeField {...base} value={null} onValueChange={() => {}} />);
    expect(field()).toHaveValue('');
  });
});
