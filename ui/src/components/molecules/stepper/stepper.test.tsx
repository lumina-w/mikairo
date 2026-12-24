import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Stepper } from '@/components/molecules/stepper';

const labels = {
  decrease: 'Subtract 250 ml',
  increase: 'Add 250 ml',
  minimumReached: 'It cannot go below 0',
  maximumReached: '3000 ml is the most',
};
const base = { 'aria-label': 'Drink water', labels, step: 250, max: 3000, locale: 'en' };

describe('Stepper', () => {
  it('renders on the server as a named group with a spin button and its values (WCAG 1.3.1, 4.1.2)', () => {
    const html = renderToStaticMarkup(<Stepper {...base} defaultValue={750} unit="ml" />);
    expect(html).toContain('role="group"');
    expect(html).toContain('role="spinbutton"');
    render(<Stepper {...base} defaultValue={750} unit="ml" />);
    expect(screen.getByRole('group', { name: 'Drink water' })).toBeInTheDocument();
    const value = screen.getByRole('spinbutton', { name: 'Drink water' });
    expect(value).toHaveValue('750');
    expect(value).toHaveAttribute('aria-valuenow', '750');
    expect(value).toHaveAttribute('aria-valuemin', '0');
    expect(value).toHaveAttribute('aria-valuemax', '3000');
    expect(value).toHaveAttribute('aria-valuetext', '750 ml');
    expect(screen.getByRole('button', { name: 'Subtract 250 ml' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add 250 ml' })).toBeInTheDocument();
  });

  it('steps with the buttons and announces the new value politely (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Stepper {...base} defaultValue={500} unit="ml" onValueChange={onValueChange} />);
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    expect(onValueChange).toHaveBeenLastCalledWith(750);
    expect(screen.getByRole('spinbutton')).toHaveValue('750');
    const live = screen.getByText('750 ml', { selector: '[aria-live="polite"]' });
    expect(live).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Subtract 250 ml' }));
    expect(onValueChange).toHaveBeenLastCalledWith(500);
  });

  it('leaves the live region empty after a key, since the spin button reads its own value', async () => {
    const user = userEvent.setup();
    const { container } = render(<Stepper {...base} defaultValue={500} unit="ml" />);
    const live = container.querySelector('[aria-live="polite"]');
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    expect(live).toHaveTextContent('750 ml');
    await user.click(screen.getByRole('spinbutton'));
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuetext', '1000 ml');
    expect(live).toBeEmptyDOMElement();
  });

  it('follows the spin button keys: arrows, Page Up and Down, Home and End', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Stepper {...base} step={10} defaultValue={500} onValueChange={onValueChange} />);
    const value = screen.getByRole('spinbutton');
    await user.click(value);
    await user.keyboard('{ArrowUp}');
    expect(onValueChange).toHaveBeenLastCalledWith(510);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(onValueChange).toHaveBeenLastCalledWith(490);
    await user.keyboard('{PageUp}');
    expect(onValueChange).toHaveBeenLastCalledWith(590);
    await user.keyboard('{PageDown}');
    expect(onValueChange).toHaveBeenLastCalledWith(490);
    await user.keyboard('{End}');
    expect(onValueChange).toHaveBeenLastCalledWith(3000);
    await user.keyboard('{Home}');
    expect(onValueChange).toHaveBeenLastCalledWith(0);
  });

  it('reaches every control with Tab, buttons included (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<Stepper {...base} defaultValue={500} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Subtract 250 ml' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('spinbutton')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Add 250 ml' })).toHaveFocus();
  });

  it('stops at the limits and says why on the inert button', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <Stepper {...base} defaultValue={0} onValueChange={onValueChange} />,
    );
    const minus = screen.getByRole('button', { name: 'Subtract 250 ml' });
    expect(minus).toHaveAttribute('aria-disabled', 'true');
    expect(minus).toHaveAccessibleDescription('It cannot go below 0');
    await user.click(minus);
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(<Stepper {...base} value={3000} onValueChange={onValueChange} />);
    const plus = screen.getByRole('button', { name: 'Add 250 ml' });
    expect(plus).toHaveAttribute('aria-disabled', 'true');
    expect(plus).toHaveAccessibleDescription('3000 ml is the most');
    await user.click(plus);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('commits a typed value on Enter, clamped to the limits', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Stepper {...base} defaultValue={500} onValueChange={onValueChange} />);
    const value = screen.getByRole('spinbutton');
    await user.tripleClick(value);
    await user.keyboard('1200{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(1200);
    await user.tripleClick(value);
    await user.keyboard('9999');
    await user.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(3000);
    expect(value).toHaveValue('3000');
  });

  it('drops a value that is not a number, and Escape restores the value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Stepper {...base} defaultValue={500} onValueChange={onValueChange} />);
    const value = screen.getByRole('spinbutton');
    await user.tripleClick(value);
    await user.keyboard('abc');
    await user.tab();
    expect(value).toHaveValue('500');
    await user.tripleClick(value);
    await user.keyboard('800{Escape}');
    expect(value).toHaveValue('500');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('writes the locale decimal separator and reads a comma or a point', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Stepper
        aria-label="Minimum"
        labels={labels}
        locale="es-CO"
        step={0.25}
        min={0.25}
        max={5}
        defaultValue={1.5}
        unit="L"
        onValueChange={onValueChange}
      />,
    );
    const value = screen.getByRole('spinbutton');
    expect(value).toHaveValue('1,5');
    expect(value).toHaveAttribute('inputmode', 'decimal');
    expect(value).toHaveAttribute('aria-valuetext', '1,5 L');
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    expect(onValueChange).toHaveBeenLastCalledWith(1.75);
    await user.tripleClick(value);
    await user.keyboard('2.5{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(2.5);
    await user.tripleClick(value);
    await user.keyboard('3,333{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(3.33);
  });

  it('steps by tenths without float drift', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Stepper {...base} step={0.1} max={1} defaultValue={0.2} onValueChange={onValueChange} />,
    );
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    expect(onValueChange).toHaveBeenLastCalledWith(0.3);
  });

  it('uses a numeric keyboard for whole numbers and the custom spoken value', () => {
    render(<Stepper {...base} defaultValue={2} valueText={(text) => `${text} glasses`} unit="x" />);
    const value = screen.getByRole('spinbutton');
    expect(value).toHaveAttribute('inputmode', 'numeric');
    expect(value).toHaveAttribute('aria-valuetext', '2 glasses');
  });

  it('works controlled, following the value it is given', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [amount, setAmount] = useState(250);
      return (
        <>
          <Stepper {...base} value={amount} onValueChange={setAmount} />
          <output>{amount}</output>
        </>
      );
    }
    render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    expect(screen.getByRole('status')).toHaveTextContent('500');
    expect(screen.getByRole('spinbutton')).toHaveValue('500');
  });

  it('is named by a visible label through its id and sends its value with a form (WCAG 3.3.2)', () => {
    const { container } = render(
      <form>
        <label htmlFor="goal">Goal</label>
        <Stepper id="goal" labels={labels} name="goal" defaultValue={1000} step={250} />
      </form>,
    );
    expect(screen.getByRole('spinbutton', { name: 'Goal' })).toBeInTheDocument();
    const form = container.querySelector('form');
    expect(new FormData(form ?? undefined).get('goal')).toBe('1000');
  });

  it('stays focusable when disabled, ignores every change and says why', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Stepper
        {...base}
        defaultValue={500}
        disabled
        disabledReason="Logs of past weeks cannot change"
        onValueChange={onValueChange}
      />,
    );
    const value = screen.getByRole('spinbutton');
    expect(value).toHaveAttribute('aria-disabled', 'true');
    expect(value).toHaveAttribute('readonly');
    expect(value).toHaveAccessibleDescription('Logs of past weeks cannot change');
    await user.click(screen.getByRole('button', { name: 'Add 250 ml' }));
    await user.click(value);
    await user.keyboard('{ArrowUp}');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add 250 ml' })).toHaveAccessibleDescription(
      'Logs of past weeks cannot change',
    );
  });

  it('keeps both buttons 44 px square at both sizes (WCAG 2.5.8)', () => {
    const { rerender } = render(<Stepper {...base} />);
    for (const size of ['md', 'lg'] as const) {
      rerender(<Stepper {...base} size={size} />);
      expect(screen.getByRole('button', { name: 'Subtract 250 ml' })).toHaveClass('size-tap');
      expect(screen.getByRole('button', { name: 'Add 250 ml' })).toHaveClass('size-tap');
    }
  });

  it('draws a hover fill 4 px inside each button, never on a button at its limit', () => {
    render(<Stepper {...base} />);
    for (const button of screen.getAllByRole('button'))
      expect(button.className.split(' ')).toEqual(
        expect.arrayContaining([
          'before:inset-1',
          'not-data-inactive:hover:before:bg-surface-sunken',
        ]),
      );
  });

  it('sets the group height for each size', () => {
    const { rerender } = render(<Stepper {...base} />);
    expect(screen.getByRole('group')).toHaveClass('h-control-md');
    rerender(<Stepper {...base} size="lg" />);
    expect(screen.getByRole('group')).toHaveClass('h-control-lg');
  });

  it('requires the texts of its buttons, a name and the reason of a disabled Stepper', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The texts of the buttons are required.
    expect(<Stepper aria-label="Drink water" />).toBeTruthy();
    // @ts-expect-error The spin button needs a name: aria-label, aria-labelledby or id.
    expect(<Stepper labels={labels} />).toBeTruthy();
    // @ts-expect-error A disabled Stepper says why.
    expect(<Stepper {...base} disabled />).toBeTruthy();
  });
});
