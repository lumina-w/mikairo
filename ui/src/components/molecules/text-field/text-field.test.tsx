import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TextField } from '@/components/molecules/text-field';

describe('TextField', () => {
  it('renders on the server with the label pointing at the input', () => {
    const html = renderToStaticMarkup(<TextField id="name" label="Name" />);
    expect(html).toContain('for="name"');
    expect(html).toContain('id="name"');
    expect(html).toContain('type="text"');
  });

  it('names an email input and describes it with the helper and the counter', async () => {
    const user = userEvent.setup();
    render(<TextField type="email" label="Email" helper="Use your sign-in email" counter="0/80" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAccessibleDescription('Use your sign-in email 0/80');
    await user.type(input, 'ana@example.com');
    expect(input).toHaveValue('ana@example.com');
  });

  it('shows the error in place of the helper and marks the input invalid', () => {
    render(<TextField label="Email" helper="Use your sign-in email" error="Enter an email" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter an email');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an email');
  });

  it('sizes the input', () => {
    render(<TextField label="Name" size="lg" />);
    expect(screen.getByRole('textbox', { name: 'Name' }).parentElement).toHaveClass('h-control-lg');
  });

  it('keeps a disabled input focusable and explains why', async () => {
    const user = userEvent.setup();
    render(<TextField label="Email" disabled disabledReason="Comes from Google" />);
    await user.tab();
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-disabled', 'true');
    expect(input).toHaveAccessibleDescription('Comes from Google');
    expect(screen.getByText('Email')).toHaveClass('text-fg-subtle');
  });

  it('keeps a read-only input with its reason', () => {
    render(<TextField label="Plan" defaultValue="Free" readOnly readOnlyReason="Set by billing" />);
    const input = screen.getByRole('textbox', { name: 'Plan' });
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveAccessibleDescription('Set by billing');
  });
});
