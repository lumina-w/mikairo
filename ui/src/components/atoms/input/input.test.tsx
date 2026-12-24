import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Input } from '@/components/atoms/input';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Input', () => {
  it('renders on the server as a text input at the 44 px medium height (WCAG 2.5.8)', () => {
    const html = renderToStaticMarkup(<Input placeholder="Example" aria-label="Name" />);
    expect(html).toContain('type="text"');
    expect(html).toContain('h-control-md');
  });

  it('passes autocomplete and inputMode through and takes typing (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <Input
        placeholder="Example"
        aria-label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(input).toHaveAttribute('inputmode', 'email');
    await user.type(input, 'ana@example.com');
    expect(input).toHaveValue('ana@example.com');
  });

  it('marks an empty date or time with data-empty until it has a value', () => {
    const { rerender } = render(
      <Input placeholder="Example" aria-label="Start" type="date" value="" onChange={() => {}} />,
    );
    const input = screen.getByLabelText('Start');
    expect(input).toHaveAttribute('data-empty');
    rerender(
      <Input
        placeholder="Example"
        aria-label="Start"
        type="date"
        value="2026-12-19"
        onChange={() => {}}
      />,
    );
    expect(input).not.toHaveAttribute('data-empty');
  });

  it('never marks a text input as empty', () => {
    render(<Input placeholder="Example" aria-label="Name" />);
    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveAttribute('data-empty');
  });

  it('marks itself invalid with aria-invalid, not only the danger border (WCAG 1.4.1, 3.3.1)', () => {
    render(<Input placeholder="Example" aria-label="Email" invalid />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.parentElement?.className).toContain('border-danger');
  });

  it('renders the trailing slot, the large size and the unavailable states (WCAG 4.1.2)', () => {
    render(
      <>
        <Input
          placeholder="Example"
          aria-label="Password"
          type="password"
          size="lg"
          trailing={<button type="button">Show</button>}
        />
        <Input
          placeholder="Example"
          aria-label="Disabled"
          disabled
          disabledReason="Your email cannot change here"
        />
        <Input
          placeholder="Example"
          aria-label="Read only"
          readOnly
          readOnlyReason="It comes from your Google account"
        />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Show' })).toBeInTheDocument();
    expect(screen.getByLabelText('Password').parentElement?.className).toContain('h-control-lg');
    const disabled = screen.getByRole('textbox', { name: 'Disabled' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAttribute('readonly');
    expect(disabled).toHaveAccessibleDescription('Your email cannot change here');
    const readOnly = screen.getByRole('textbox', { name: 'Read only' });
    expect(readOnly).toHaveAttribute('readonly');
    expect(readOnly).toHaveAccessibleDescription('It comes from your Google account');
  });

  it('leaves the password toggle out while disabled and keeps it while read-only', () => {
    const { rerender } = render(
      <Input
        aria-label="Password"
        placeholder="8 characters or more"
        type="password"
        revealLabel="Show password"
        disabled
        disabledReason="Finish the email first"
      />,
    );
    expect(screen.queryByRole('button', { name: 'Show password' })).not.toBeInTheDocument();
    rerender(
      <Input
        aria-label="Password"
        placeholder="8 characters or more"
        type="password"
        revealLabel="Show password"
        readOnly
        readOnlyReason="Set by your administrator"
      />,
    );
    expect(screen.getByRole('button', { name: 'Show password' })).toBeInTheDocument();
  });

  it('shows and hides the password with its toggle, cross-fading the icons (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const animate = vi.fn();
    Object.assign(HTMLElement.prototype, { animate });
    render(
      <Input
        placeholder="Example"
        aria-label="Password"
        type="password"
        revealLabel="Show password"
        defaultValue="correct horse"
      />,
    );
    const input = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(animate).toHaveBeenCalledTimes(1);
    const [eye, eyeOff] = Array.from(toggle.querySelectorAll('svg'));
    expect(eye).toHaveClass('opacity-0');
    expect(eyeOff).toHaveClass('opacity-100');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'password');
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  });

  it('passes its ref to the native input', () => {
    const objectRef = { current: null as HTMLInputElement | null };
    const callback = vi.fn();
    render(
      <>
        <Input placeholder="Example" aria-label="One" ref={objectRef} />
        <Input placeholder="Example" aria-label="Two" ref={callback} />
      </>,
    );
    expect(objectRef.current).toBe(screen.getByLabelText('One'));
    expect(callback).toHaveBeenCalledWith(screen.getByLabelText('Two'));
  });
});

describe('Input disabled', () => {
  it('stays focusable and shows its reason on focus', async () => {
    const user = userEvent.setup();
    render(
      <Input
        placeholder="Example"
        aria-label="Email"
        disabled
        disabledReason="Your email cannot change here"
        defaultValue="a@b.co"
      />,
    );
    await user.tab();
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(
      await screen.findByText('Your email cannot change here', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('x');
    expect(screen.getByRole('textbox')).toHaveValue('a@b.co');
  });
});

describe('Input accessibility', () => {
  it('is reached with Tab and draws the focus outline on its box (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<Input placeholder="Example" aria-label="Name" />);
    await user.tab();
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveFocus();
    const box = input.parentElement?.className ?? '';
    expect(box).toContain('has-[input:focus-visible]:outline-action');
    expect(box).toContain('has-[input:focus-visible]:outline-(length:--mk-border-width-focus)');
    expect(box).toContain('has-[input:focus-visible]:outline-offset-(--mk-offset-focus)');
  });

  it('keeps its border at 3:1 on every surface it sits on, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const surface of ['bg', 'surface', 'surface-sunken'] as const)
        expect(
          contrastRatio(tokens.color[mode]['border-control'], tokens.color[mode][surface]),
          `border-control on ${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it('closes the reason with Escape and keeps the focus in the field (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <Input
        placeholder="Example"
        aria-label="Email"
        readOnly
        readOnlyReason="It comes from your Google account"
      />,
    );
    await user.tab();
    expect(
      await screen.findByText('It comes from your Google account', { selector: '[data-side]' }),
    ).toBeVisible();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByText('It comes from your Google account', { selector: '[data-side]' }),
    ).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus();
  });
});
