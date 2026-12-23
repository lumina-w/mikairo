import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  CheckboxGroup,
  type CheckboxGroupOption,
  type CheckboxGroupProps,
} from '@/components/molecules/checkbox-group';

const areas: CheckboxGroupOption[] = [
  { value: 'health', label: 'Health' },
  { value: 'work', label: 'Work' },
  { value: 'money', label: 'Money' },
  { value: 'home', label: 'Home', description: 'Your space and chores' },
];

const labels = {
  counter: (count: number, max: number) => `${count} of ${max} chosen`,
  maxReached: 'You have already chosen three. Uncheck one to change it.',
};

const base: CheckboxGroupProps = {
  legend: 'Choose up to three areas',
  name: 'focus_areas',
  options: areas,
  value: [],
  max: 3,
  labels,
  onValueChange: () => {},
};

function Controlled({ onValueChange, ...props }: Partial<CheckboxGroupProps>) {
  const [value, setValue] = useState<string[]>(props.value ?? []);
  return (
    <CheckboxGroup
      {...base}
      {...(props as object)}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
    />
  );
}

describe('CheckboxGroup', () => {
  it('renders on the server as a fieldset named by its legend, with the counter', () => {
    const html = renderToStaticMarkup(<CheckboxGroup {...base} />);
    expect(html).toContain('<fieldset');
    expect(html).toContain('<legend');
    expect(html.match(/type="checkbox"/g)).toHaveLength(4);
    expect(html).toContain('0 of 3 chosen');
    expect(html).toContain('aria-live="polite"');
  });

  it('names the group and each option, and describes an option with its description (WCAG 1.3.1)', () => {
    render(<CheckboxGroup {...base} />);
    expect(screen.getByRole('group', { name: 'Choose up to three areas' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Home' })).toHaveAccessibleDescription(
      'Your space and chores',
    );
  });

  it('reports the values in the order they were checked and updates the live counter (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'Money' }));
    await user.click(screen.getByRole('checkbox', { name: 'Health' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['money', 'health']);
    expect(screen.getByText('2 of 3 chosen')).toHaveAttribute('aria-live', 'polite');
    await user.click(screen.getByRole('checkbox', { name: 'Money' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['health']);
    expect(screen.getByText('1 of 3 chosen')).toBeInTheDocument();
  });

  it('blocks the unchecked options at the maximum and keeps them focusable (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled value={['health', 'work']} onValueChange={onValueChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'Money' }));
    // A blocked box is remounted, so it is queried again after each change.
    const home = () => screen.getByRole('checkbox', { name: 'Home' });
    expect(home()).toHaveAttribute('aria-disabled', 'true');
    expect(home()).not.toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Money' })).not.toHaveAttribute('aria-disabled');
    await user.click(home());
    expect(home()).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    // Unchecking one frees the others again.
    await user.click(screen.getByRole('checkbox', { name: 'Work' }));
    expect(home()).not.toHaveAttribute('aria-disabled');
    await user.click(home());
    expect(home()).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith(['health', 'money', 'home']);
  });

  it('describes the group with the hint then the error, marks it invalid and announces it (WCAG 3.3.1)', () => {
    render(<CheckboxGroup {...base} hint="You can change them later" error="Choose one area" />);
    const group = screen.getByRole('group', { name: 'Choose up to three areas' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('You can change them later Choose one area');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one area');
  });

  it('shows no error and no invalid state without an error', () => {
    render(<CheckboxGroup {...base} />);
    const group = screen.getByRole('group', { name: 'Choose up to three areas' });
    expect(group).not.toHaveAttribute('aria-invalid');
    expect(group).not.toHaveAttribute('aria-describedby');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reaches every option with Tab and toggles it with Space (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled onValueChange={onValueChange} />);
    await user.tab();
    const first = screen.getAllByRole('checkbox')[0];
    expect(first).toHaveFocus();
    await user.keyboard(' ');
    expect(first).toBeChecked();
    await user.tab();
    expect(screen.getAllByRole('checkbox')[1]).toHaveFocus();
  });

  it('keeps every box 44 px square (WCAG 2.5.8)', () => {
    render(<CheckboxGroup {...base} />);
    for (const box of screen.getAllByRole('checkbox'))
      expect(box.parentElement?.className).toContain('size-tap');
  });

  it('blocks every option when disabled, still reachable with Tab', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <CheckboxGroup
        {...base}
        disabled
        disabledReason="Saving your answer"
        onValueChange={onValueChange}
      />,
    );
    const boxes = screen.getAllByRole('checkbox');
    for (const box of boxes) expect(box).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    expect(boxes[0]).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps a hidden legend as the name of the group', () => {
    render(<CheckboxGroup {...base} legendHidden />);
    expect(screen.getByRole('group', { name: 'Choose up to three areas' })).toBeInTheDocument();
    expect(screen.getByText('Choose up to three areas')).toHaveClass('sr-only');
  });

  it('shows no counter without a maximum', () => {
    render(<CheckboxGroup {...base} max={undefined} />);
    expect(screen.queryByText(/chosen/)).not.toBeInTheDocument();
  });

  it('sizes one column to its options and lets two columns ask their container', () => {
    const { container, rerender } = render(<CheckboxGroup {...base} />);
    expect(container.querySelector('.\\@container')).toBeNull();
    rerender(<CheckboxGroup {...base} columns={2} />);
    expect(container.querySelector('.\\@container')).not.toBeNull();
  });
});
