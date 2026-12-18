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

  it('is named by its text alone and hides the mark', async () => {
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

  it('swaps the mark for a spinner while loading, blocks clicks and says why', async () => {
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

  it('stays focusable when disabled and shows the reason on focus', async () => {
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
});
