import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServingField } from '@/components/molecules/serving-field';

const base: ComponentProps<typeof ServingField> = {
  label: 'Measure in glasses',
  helper: 'Each tap adds one glass',
  defaultServing: 250,
  amount: {
    label: 'Glass size',
    helper: 'How much one glass holds',
    placeholder: '250',
    labels: { milliliters: 'ml', liters: 'L', unit: 'Unit' },
  },
  errorMessages: {
    valueMissing: 'Fill in the glass size',
    badInput: 'Enter a number',
    rangeUnderflow: 'Too little',
    rangeOverflow: 'Too much',
  },
  locale: 'en',
};

const toggle = () => screen.getByRole('switch', { name: 'Measure in glasses' });
const sizeField = () => screen.queryByRole('textbox', { name: /Glass size/ });

describe('ServingField', () => {
  it('starts off, without the size, described by its helper', () => {
    render(<ServingField {...base} />);
    expect(toggle()).not.toBeChecked();
    expect(toggle()).toHaveAccessibleDescription('Each tap adds one glass');
    expect(sizeField()).toBeNull();
  });

  it('turns on with the default serving and reports it in millilitres', async () => {
    const onValueChange = vi.fn();
    render(<ServingField {...base} onValueChange={onValueChange} />);
    await userEvent.click(toggle());
    expect(onValueChange).toHaveBeenLastCalledWith(250);
    expect(sizeField()).toHaveValue('250');
    expect(toggle()).toHaveFocus();
  });

  it('reports a new size, and brings it back after turning off and on', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <ServingField {...base} name="serving" defaultValue={250} onValueChange={onValueChange} />,
    );
    const field = sizeField();
    if (!field) throw new Error('no size field');
    await userEvent.clear(field);
    await userEvent.type(field, '330');
    expect(onValueChange).toHaveBeenLastCalledWith(330);
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('330');
    await userEvent.click(toggle());
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(sizeField()).toBeNull();
    expect(container.querySelector('input[type="hidden"]')).toBeNull();
    await userEvent.click(toggle());
    expect(onValueChange).toHaveBeenLastCalledWith(330);
  });

  it('keeps the serving when disabled and says why', async () => {
    const onValueChange = vi.fn();
    render(
      <ServingField
        {...base}
        defaultValue={250}
        disabled
        disabledReason="It never changes"
        onValueChange={onValueChange}
      />,
    );
    expect(toggle()).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(toggle());
    expect(onValueChange).not.toHaveBeenCalled();
    expect(toggle()).toBeChecked();
  });
});
