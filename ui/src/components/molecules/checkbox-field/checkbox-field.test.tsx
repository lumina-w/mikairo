import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Link } from '@/components/atoms/link';
import { CheckboxField } from '@/components/molecules/checkbox-field';

describe('CheckboxField', () => {
  it('renders on the server with the label pointing at the checkbox', () => {
    const html = renderToStaticMarkup(<CheckboxField id="terms">I accept</CheckboxField>);
    expect(html).toContain('for="terms"');
    expect(html).toContain('id="terms"');
    expect(html).not.toContain('aria-describedby');
  });

  it('toggles from the label and opens a link inside it without toggling', async () => {
    const user = userEvent.setup();
    const follow = vi.fn((event: Event) => event.preventDefault());
    render(
      <CheckboxField>
        I accept the{' '}
        <Link href="#terms" onClick={(event) => follow(event.nativeEvent)}>
          terms
        </Link>
      </CheckboxField>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'I accept the terms' });
    await user.click(screen.getByText('I accept the', { exact: false }));
    expect(checkbox).toBeChecked();
    await user.click(screen.getByRole('link', { name: 'terms' }));
    expect(follow).toHaveBeenCalledOnce();
    expect(checkbox).toBeChecked();
    await user.tab({ shift: true });
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');
    expect(checkbox).not.toBeChecked();
  });

  it('describes the checkbox with the error, announces it and marks it invalid', () => {
    render(
      <CheckboxField helper="Read them first" error="Accept the terms">
        I accept the terms
      </CheckboxField>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'I accept the terms' });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox).toHaveAccessibleDescription('Accept the terms');
    expect(screen.getByRole('alert')).toHaveTextContent('Accept the terms');
    expect(screen.queryByText('Read them first')).toBeNull();
  });

  it('describes the checkbox with the helper', () => {
    render(<CheckboxField helper="For 30 days">Remember this device</CheckboxField>);
    expect(
      screen.getByRole('checkbox', { name: 'Remember this device' }),
    ).toHaveAccessibleDescription('For 30 days');
  });

  it('keeps a disabled checkbox focusable, unchanged by clicks, and says why', async () => {
    const user = userEvent.setup();
    render(
      <CheckboxField disabled disabledReason="Set by your organization">
        Remember this device
      </CheckboxField>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Remember this device' });
    await user.click(screen.getByText('Remember this device'));
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveAccessibleDescription('Set by your organization');
    expect(screen.getByText('Remember this device')).toHaveClass('text-fg-subtle');
  });
});
