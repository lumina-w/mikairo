import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from '@/components/atoms/checkbox';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Checkbox', () => {
  it('renders on the server as a native checkbox over a 44 px hit area (WCAG 2.5.8, 4.1.2)', () => {
    const html = renderToStaticMarkup(<Checkbox aria-label="Accept" />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('size-tap');
  });

  it('toggles with the pointer and the space key (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Accept" />);
    const checkbox = screen.getByRole('checkbox', { name: 'Accept' });
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    await user.keyboard(' ');
    expect(checkbox).not.toBeChecked();
  });

  it('marks itself invalid and stays unchangeable when disabled (WCAG 4.1.2)', async () => {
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

  it('draws a check mark when checked and keeps the danger border of an invalid box (WCAG 1.4.1)', () => {
    const { container } = render(<Checkbox aria-label="Accept" invalid defaultChecked />);
    const box = container.querySelector('input + span') as HTMLElement;
    const check = box.querySelector('svg');
    expect(check).toHaveAttribute('aria-hidden', 'true');
    expect(check).toHaveAttribute('stroke-width', '3');
    expect(check).toHaveClass('size-(--mk-size-icon-sm)');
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
  it('keeps the border and the checked fill at 3:1 on the surfaces, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const part of ['border-control', 'action'] as const)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][part], tokens.color[mode][surface]),
            `${part} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(3);
  });

  it('draws the focus outline on the box, also when disabled (WCAG 2.4.7)', () => {
    const { container } = render(
      <>
        <Checkbox aria-label="Accept" />
        <Checkbox aria-label="Locked" disabled disabledReason="Accept the terms first" />
      </>,
    );
    for (const box of container.querySelectorAll<HTMLElement>('input + span'))
      expect(box.className).toMatch(
        /peer-focus-visible:outline-action.*peer-focus-visible:outline-solid/,
      );
  });

  it('closes the reason with Escape and keeps the focus on the box (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Terms" disabled disabledReason="Accept the terms first" />);
    await user.tab();
    expect(
      await screen.findByText('Accept the terms first', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Accept the terms first', { selector: '[data-side]' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Terms' })).toHaveFocus();
  });
});
