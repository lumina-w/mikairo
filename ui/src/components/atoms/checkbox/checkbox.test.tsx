import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from '@/components/atoms/checkbox';

describe('Checkbox', () => {
  it('renders on the server as a native checkbox over a 44 px hit area', () => {
    const html = renderToStaticMarkup(<Checkbox aria-label="Accept" />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('size-tap');
  });

  it('toggles with the pointer and the space key', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Accept" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    await user.keyboard(' ');
    expect(checkbox).not.toBeChecked();
  });

  it('marks itself invalid and stays unchangeable when disabled', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Checkbox aria-label="Invalid" invalid />
        <Checkbox aria-label="Disabled" disabled disabledReason="Accept the terms first" />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Invalid' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    const disabled = screen.getByRole('checkbox', { name: 'Disabled' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAccessibleDescription('Accept the terms first');
    await user.tab();
    await user.tab();
    expect(disabled).toHaveFocus();
    expect(
      await screen.findByText('Accept the terms first', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard(' ');
    expect(disabled).not.toBeChecked();
    await user.click(disabled);
    expect(disabled).not.toBeChecked();
  });

  it('does not report a change when a controlled box is disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Checkbox
        aria-label="Reminders"
        checked={false}
        onChange={onChange}
        disabled
        disabledReason="You already chose three"
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Reminders' });
    await user.click(box);
    await user.keyboard(' ');
    expect(onChange).not.toHaveBeenCalled();
    expect(box).not.toBeChecked();
  });

  it('draws a check mark when checked and keeps the danger border of an invalid box', () => {
    const { container } = render(<Checkbox aria-label="Accept" invalid defaultChecked />);
    const box = container.querySelector('input + span') as HTMLElement;
    expect(box.querySelector('svg')).not.toBeNull();
    expect(box.className).toContain('peer-checked:[&>svg]:opacity-100');
    expect(box.className).toContain('peer-checked:border-danger');
    expect(box.className).not.toContain('peer-checked:border-action');
  });

  it('keeps the danger border of an invalid box under the pointer', () => {
    const { container } = render(
      <>
        <Checkbox aria-label="Invalid" invalid />
        <Checkbox aria-label="Valid" />
      </>,
    );
    const [invalid, valid] = container.querySelectorAll<HTMLElement>('input + span');
    expect(invalid!.className).not.toContain('peer-hover:border-fg-subtle');
    expect(valid!.className).toContain('peer-hover:border-fg-subtle');
  });
});
