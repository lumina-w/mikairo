import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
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
        <Checkbox aria-label="Disabled" disabled />
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Invalid' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    const disabled = screen.getByRole('checkbox', { name: 'Disabled' });
    await user.click(disabled);
    expect(disabled).not.toBeChecked();
  });
});
