import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { FormField } from '@/components/molecules/form-field';

describe('FormField', () => {
  it('renders on the server with the label pointing at the control', () => {
    const html = renderToStaticMarkup(
      <FormField id="email" label="Email">
        {(control) => <Input {...control} />}
      </FormField>,
    );
    expect(html).toContain('for="email"');
    expect(html).toContain('id="email"');
    expect(html).not.toContain('aria-describedby');
  });

  it('names the control and describes it with the helper and the counter', () => {
    render(
      <FormField label="Name" helper="Shown on your profile" counter="3/40">
        {(control) => <Input defaultValue="Ana" {...control} />}
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).toHaveAccessibleDescription('Shown on your profile 3/40');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('replaces the helper with the error, announces it and marks the control invalid', () => {
    render(
      <FormField label="Email" helper="Use your work email" error="Enter an email">
        {(control) => <Input type="email" {...control} />}
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter an email');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an email');
    expect(screen.queryByText('Use your work email')).toBeNull();
  });

  it('softens the label when disabled and keeps the control reachable', async () => {
    const user = userEvent.setup();
    render(
      <FormField label="Email" disabled>
        {(control) => <Input disabled disabledReason="Comes from Google" {...control} />}
      </FormField>,
    );
    expect(screen.getByText('Email')).toHaveClass('text-fg-subtle');
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveFocus();
  });

  it('wires a checkbox the same way', () => {
    render(
      <FormField label="Remember this device" error="Choose an option">
        {(control) => <Checkbox {...control} />}
      </FormField>,
    );
    expect(
      screen.getByRole('checkbox', { name: 'Remember this device' }),
    ).toHaveAccessibleDescription('Choose an option');
  });
});
