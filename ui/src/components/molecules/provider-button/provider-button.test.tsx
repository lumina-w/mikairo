import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ProviderButton } from '@/components/molecules/provider-button';

describe('ProviderButton', () => {
  it('renders on the server as a secondary button that leads with the Google mark', () => {
    const html = renderToStaticMarkup(<ProviderButton>Continue with Google</ProviderButton>);
    expect(html).toContain('type="button"');
    expect(html).toContain('data-provider-mark="google"');
    expect(html).toContain('<image href=');
    expect(html.indexOf('data-provider-mark')).toBeLessThan(html.indexOf('Continue with Google'));
  });

  it('is named by its text alone and hides the mark (WCAG 1.1.1)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container } = render(
      <ProviderButton onClick={onClick}>Continuar con Google</ProviderButton>,
    );
    const button = screen.getByRole('button', { name: 'Continuar con Google' });
    expect(button).toHaveClass('border-border-control', 'bg-surface');
    expect(container.querySelector('[data-provider-mark]')).toHaveAttribute('aria-hidden', 'true');
    await user.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('swaps the mark for a spinner while loading, blocks clicks and says why (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container } = render(
      <ProviderButton loading loadingReason="Opening Google sign-in" onClick={onClick}>
        Continue with Google
      </ProviderButton>,
    );
    const button = screen.getByRole('button', { name: 'Continue with Google' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(container.querySelector('[data-provider-mark]')).toBeNull();
    expect(button).toHaveAccessibleDescription('Opening Google sign-in');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays focusable when disabled and shows the reason on focus (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    render(
      <ProviderButton disabled disabledReason="Accept the terms to continue">
        Continue with Google
      </ProviderButton>,
    );
    await user.tab();
    const button = screen.getByRole('button', { name: 'Continue with Google' });
    expect(button).toHaveFocus();
    expect(button).toHaveAccessibleDescription('Accept the terms to continue');
    expect(
      await screen.findByText('Accept the terms to continue', { selector: '[data-side]' }),
    ).toBeInTheDocument();
  });

  it('starts sign-in from the keyboard with Enter and Space (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<ProviderButton onClick={onClick}>Continue with Google</ProviderButton>);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('closes the reason tooltip with Escape while the focus stays (WCAG 1.4.13)', async () => {
    const user = userEvent.setup();
    render(
      <ProviderButton disabled disabledReason="Accept the terms to continue">
        Continue with Google
      </ProviderButton>,
    );
    await user.tab();
    expect(
      await screen.findByText('Accept the terms to continue', { selector: '[data-side]' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByText('Accept the terms to continue', { selector: '[data-side]' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toHaveFocus();
  });

  it('keeps a 44 px high hit area at every size (WCAG 2.5.8)', () => {
    const { rerender } = render(<ProviderButton size="sm">Continue with Google</ProviderButton>);
    expect(screen.getByRole('button')).toHaveClass('h-control-sm', 'before:h-tap');
    rerender(<ProviderButton size="md">Continue with Google</ProviderButton>);
    expect(screen.getByRole('button')).toHaveClass('h-control-md');
    rerender(<ProviderButton size="lg">Continue with Google</ProviderButton>);
    expect(screen.getByRole('button')).toHaveClass('h-control-lg');
  });
});
