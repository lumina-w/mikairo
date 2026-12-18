import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PasswordField } from '@/components/molecules/password-field';

describe('PasswordField', () => {
  it('renders on the server as a hidden password with its label', () => {
    const html = renderToStaticMarkup(
      <PasswordField id="password" label="Password" revealLabel="Show password" />,
    );
    expect(html).toContain('for="password"');
    expect(html).toContain('type="password"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('shows and hides the password with a pressed toggle that keeps its name', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" revealLabel="Show password" defaultValue="secret" />);
    const input = screen.getByLabelText('Password');
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(toggle);
    expect(input).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('reaches the toggle with the keyboard after the input', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Password" revealLabel="Show password" />);
    await user.tab();
    expect(screen.getByLabelText('Password')).toHaveFocus();
    await user.tab();
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('describes the input with the error and marks it invalid', () => {
    render(
      <PasswordField
        label="Password"
        revealLabel="Show password"
        helper="At least 8 characters"
        error="Wrong password"
      />,
    );
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Wrong password');
    expect(screen.getByRole('alert')).toHaveTextContent('Wrong password');
  });

  it('sizes the input', () => {
    render(<PasswordField label="Password" revealLabel="Show password" size="lg" />);
    expect(screen.getByLabelText('Password').parentElement).toHaveClass('h-control-lg');
  });
});
