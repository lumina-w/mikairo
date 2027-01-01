import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NumberWithUnit } from '@/components/molecules/number-with-unit';

const errorMessages = {
  valueMissing: 'Fill in this field',
  badInput: 'Enter a number',
  rangeUnderflow: 'Enter at least 1',
  rangeOverflow: 'Enter at most 600',
};
const base = {
  label: 'Daily goal',
  helper: 'The time that completes the day',
  placeholder: '30',
  unit: 'min',
  min: 1,
  max: 600,
  errorMessages,
  locale: 'en',
};
const volumes = [
  { value: 'ml', label: 'ml', description: 'Millilitres' },
  { value: 'l', label: 'L', description: 'Litres' },
];
const menu = {
  ...base,
  unit: undefined,
  units: volumes,
  unitLabel: 'Unit',
  max: 10000,
};

describe('NumberWithUnit', () => {
  it('renders on the server, named by the label and the unit, described by the helper (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<NumberWithUnit {...base} />);
    expect(html).toContain('Daily goal');
    expect(html).toContain('min');
    render(<NumberWithUnit {...base} />);
    const input = screen.getByRole('textbox', { name: 'Daily goal min' });
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAccessibleDescription('The time that completes the day');
    expect(input).toHaveAttribute('placeholder', '30');
  });

  it('reports the number on every change and null for text that is not a number', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<NumberWithUnit {...base} onValueChange={onValueChange} />);
    const input = screen.getByRole('textbox');
    await user.type(input, '45');
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    await user.type(input, 'x');
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it('checks the value only after the person leaves the field, then on every change (WCAG 3.3.1)', async () => {
    const user = userEvent.setup();
    render(<NumberWithUnit {...base} />);
    const input = screen.getByRole('textbox');
    await user.type(input, '900');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter at most 600');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await user.clear(input);
    await user.type(input, '0');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter at least 1');
    await user.clear(input);
    await user.type(input, 'abc');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a number');
    await user.clear(input);
    await user.type(input, '30');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).toHaveAccessibleDescription('The time that completes the day');
  });

  it('takes whole numbers only by default', async () => {
    const user = userEvent.setup();
    render(<NumberWithUnit {...base} />);
    await user.type(screen.getByRole('textbox'), '2.5');
    await user.tab();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a number');
  });

  it('writes the locale decimal separator, reads a comma or a point and rounds on leave', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <NumberWithUnit
        {...base}
        unit="L"
        decimals={2}
        min={0.25}
        max={10}
        locale="es-CO"
        defaultValue={1.5}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('1,5');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    await user.clear(input);
    await user.type(input, '2.5');
    expect(onValueChange).toHaveBeenLastCalledWith(2.5);
    await user.clear(input);
    await user.type(input, '1,255');
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(1.26);
    expect(input).toHaveValue('1,26');
  });

  it('fails an empty required field and stops the form submit with its own message', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <NumberWithUnit {...base} required name="goal" />
        <button type="submit">Save</button>
      </form>,
    );
    const input = screen.getByRole('textbox');
    expect(input).toBeRequired();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Fill in this field');
  });

  it('sends the plain number and the chosen unit with the form', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <NumberWithUnit {...menu} locale="es-CO" decimals={1} name="goal" unitName="unit" />
      </form>,
    );
    await user.type(screen.getByRole('textbox'), '1,5');
    const data = new FormData(container.querySelector('form') ?? undefined);
    expect(data.get('goal')).toBe('1.5');
    expect(data.get('unit')).toBe('ml');
  });

  it('shows an error from outside in place of the helper', () => {
    render(<NumberWithUnit {...base} error="The server refused it" />);
    expect(screen.getByRole('alert')).toHaveTextContent('The server refused it');
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('The server refused it');
  });

  it('opens a menu of units from the segment and picks one with the keyboard (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onUnitChange = vi.fn();
    render(<NumberWithUnit {...menu} onUnitChange={onUnitChange} />);
    expect(screen.getByRole('textbox', { name: 'Daily goal ml' })).toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Unit ml' });
    await user.click(trigger);
    const listbox = screen.getByRole('listbox', { name: 'Unit' });
    expect(listbox).toHaveFocus();
    expect(screen.getByRole('dialog', { name: 'Unit' })).toHaveClass(
      'w-(--radix-popover-trigger-width)',
    );
    expect(screen.getByRole('option', { name: /ml/ })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onUnitChange).toHaveBeenLastCalledWith('l');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unit L' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Daily goal L' })).toBeInTheDocument();
  });

  it('picks a unit with a click and moves with Home and End', async () => {
    const user = userEvent.setup();
    const onUnitChange = vi.fn();
    render(<NumberWithUnit {...menu} defaultUnit="l" onUnitChange={onUnitChange} />);
    await user.click(screen.getByRole('button', { name: 'Unit L' }));
    await user.keyboard('{Home}');
    expect(screen.getByRole('listbox')).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: /ml/ }).id,
    );
    await user.keyboard('{End}');
    expect(screen.getByRole('listbox')).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: /^L/ }).id,
    );
    await user.click(screen.getByRole('option', { name: /ml/ }));
    expect(onUnitChange).toHaveBeenLastCalledWith('ml');
  });

  it('closes the unit menu with Escape without changing the unit', async () => {
    const user = userEvent.setup();
    const onUnitChange = vi.fn();
    render(<NumberWithUnit {...menu} onUnitChange={onUnitChange} />);
    await user.click(screen.getByRole('button', { name: 'Unit ml' }));
    await user.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onUnitChange).not.toHaveBeenCalled();
  });

  it('works controlled, for the value and the unit', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [amount, setAmount] = useState<number | null>(500);
      const [unit, setUnit] = useState('ml');
      return (
        <>
          <NumberWithUnit
            {...menu}
            value={amount}
            onValueChange={setAmount}
            unitValue={unit}
            onUnitChange={setUnit}
          />
          <button type="button" onClick={() => setAmount(1000)}>
            Reset
          </button>
          <output>{`${amount} ${unit}`}</output>
        </>
      );
    }
    render(<Controlled />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('500');
    await user.type(input, '0');
    expect(screen.getByRole('status')).toHaveTextContent('5000 ml');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(input).toHaveValue('1000');
    await user.click(screen.getByRole('button', { name: 'Unit ml' }));
    await user.click(screen.getByRole('option', { name: /^L/ }));
    expect(screen.getByRole('status')).toHaveTextContent('1000 l');
  });

  it('leaves the unit as plain text when disabled, and says why', () => {
    render(
      <NumberWithUnit
        {...menu}
        defaultValue={2000}
        disabled
        disabledReason="The unit cannot change once the habit has logs"
      />,
    );
    expect(screen.queryByRole('button', { name: /Unit/ })).not.toBeInTheDocument();
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-disabled', 'true');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveAccessibleDescription(
      'The time that completes the day The unit cannot change once the habit has logs',
    );
  });

  it('shows a read-only value with its reason', () => {
    render(
      <NumberWithUnit
        {...base}
        defaultValue={30}
        readOnly
        readOnlyReason="The goal comes from the linked plan"
      />,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveValue('30');
  });

  it('marks the label of a required field and sets each size (WCAG 3.3.2)', () => {
    const { container, rerender } = render(<NumberWithUnit {...base} required />);
    expect(container.querySelector('[data-required]')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-required', 'true');
    expect(container.querySelector('.h-control-md')).toBeInTheDocument();
    rerender(<NumberWithUnit {...base} size="lg" />);
    expect(container.querySelector('.h-control-lg')).toBeInTheDocument();
  });
});
