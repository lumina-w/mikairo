import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mail } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/atoms/button';

describe('Button', () => {
  it('renders on the server as a type="button" with its label', () => {
    const html = renderToStaticMarkup(<Button variant="secondary">Save</Button>);
    expect(html).toContain('type="button"');
    expect(html).toContain('Save');
  });

  it('calls onClick with the pointer and the keyboard', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    screen.getByRole('button').focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('stays focusable but ignores clicks when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    await user.tab();
    expect(button).toHaveFocus();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps the label, shows a spinner and marks itself busy while loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading leadingIcon={Mail} onClick={onClick}>
        Send link
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Send link' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('.animate-sync')).not.toBeNull();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps a 44 px hit area on the small size and fills the width when asked', () => {
    render(
      <>
        <Button size="sm">Small</Button>
        <Button fullWidth>Wide</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Small' }).className).toContain('before:h-tap');
    expect(screen.getByRole('button', { name: 'Wide' }).className).toContain('w-full');
  });

  it('renders icons as decorative', () => {
    render(<Button leadingIcon={Mail}>Send link</Button>);
    expect(screen.getByRole('button').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
