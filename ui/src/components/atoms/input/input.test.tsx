import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Input } from '@/components/atoms/input';

describe('Input', () => {
  it('renders on the server as a text input at the medium height', () => {
    const html = renderToStaticMarkup(<Input aria-label="Name" />);
    expect(html).toContain('type="text"');
    expect(html).toContain('h-control-md');
  });

  it('passes autocomplete and inputMode through and takes typing', async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Email" type="email" autoComplete="email" inputMode="email" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('autocomplete', 'email');
    expect(input).toHaveAttribute('inputmode', 'email');
    await user.type(input, 'ana@example.com');
    expect(input).toHaveValue('ana@example.com');
  });

  it('marks itself invalid with aria-invalid and the danger border', () => {
    render(<Input aria-label="Email" invalid />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.parentElement?.className).toContain('border-danger');
  });

  it('renders the trailing slot, the large size and the unavailable states', () => {
    render(
      <>
        <Input
          aria-label="Password"
          type="password"
          size="lg"
          trailing={<button type="button">Show</button>}
        />
        <Input aria-label="Disabled" disabled disabledReason="Your email cannot change here" />
        <Input aria-label="Read only" readOnly />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Show' })).toBeInTheDocument();
    expect(screen.getByLabelText('Password').parentElement?.className).toContain('h-control-lg');
    const disabled = screen.getByRole('textbox', { name: 'Disabled' });
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAttribute('readonly');
    expect(disabled).toHaveAccessibleDescription('Your email cannot change here');
    expect(screen.getByRole('textbox', { name: 'Read only' })).toHaveAttribute('readonly');
  });
});

describe('Input disabled', () => {
  it('stays focusable and shows its reason on focus', async () => {
    const user = userEvent.setup();
    render(
      <Input
        aria-label="Email"
        disabled
        disabledReason="Your email cannot change here"
        defaultValue="a@b.co"
      />,
    );
    await user.tab();
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.getByRole('tooltip')).toBeVisible();
    await user.keyboard('x');
    expect(screen.getByRole('textbox')).toHaveValue('a@b.co');
  });
});
