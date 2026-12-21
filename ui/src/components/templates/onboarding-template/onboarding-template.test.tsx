import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingTemplate } from '@/components/templates/onboarding-template';

const base = {
  productName: 'Product',
  tagline: 'Small habits, every day.',
  title: 'What do you want to do?',
  progress: { step: 4, total: 12, label: 'Step 4 of 12', name: 'Onboarding progress' },
  children: <p>Options</p>,
  actions: <button type="submit">Continue</button>,
};

describe('OnboardingTemplate', () => {
  it('renders on the server with one h1 inside the main landmark', () => {
    const html = renderToStaticMarkup(<OnboardingTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('reads the step in words as the value of the bar and hides the visible copy', () => {
    render(<OnboardingTemplate {...base} />);
    const bar = screen.getByRole('progressbar', { name: 'Onboarding progress' });
    expect(bar).toHaveAttribute('aria-valuenow', '4');
    expect(bar).toHaveAttribute('aria-valuemax', '12');
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 4 of 12');
    expect(screen.getByText('Step 4 of 12', { selector: 'span' })).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('shows the question as the heading and the subtitle under it', () => {
    render(
      <OnboardingTemplate {...base} subtitle="We use it to suggest your start." mainId="main" />,
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(
      screen.getByRole('heading', { level: 1, name: 'What do you want to do?' }),
    ).toBeInTheDocument();
    expect(screen.getByText('We use it to suggest your start.')).toBeInTheDocument();
  });

  it('leaves the back button out on the first step and calls onBack when present', () => {
    const { rerender } = render(<OnboardingTemplate {...base} />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    const onBack = vi.fn();
    rerender(<OnboardingTemplate {...base} back={{ label: 'Back', onBack }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('wraps the controls and the actions in a form when it handles the submit', () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const { container } = render(<OnboardingTemplate {...base} onSubmit={onSubmit} />);
    const form = container.querySelector('form');
    expect(form).toHaveAttribute('novalidate');
    expect(form).toContainElement(screen.getByText('Options'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('renders no form without onSubmit, and the banner and tab title when given', () => {
    const { container } = render(
      <OnboardingTemplate {...base} banner={<p>Banner</p>} documentTitle="Goal · Product" />,
    );
    expect(container.querySelector('form')).toBeNull();
    expect(screen.getByText('Banner').closest('[data-slot="banner"]')).not.toBeNull();
    expect(document.title).toBe('Goal · Product');
  });
});
