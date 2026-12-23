import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  OnboardingTemplate,
  onboardingProgressValue,
} from '@/components/templates/onboarding-template';

const base = {
  productName: 'Product',
  tagline: 'Small habits, every day.',
  title: 'What do you want to do?',
  progress: { step: 4, total: 12, label: 'Step 4 of 12', name: 'Onboarding progress' },
  children: <p>Options</p>,
  actions: <button type="submit">Continue</button>,
};

describe('OnboardingTemplate', () => {
  it('renders on the server with one h1 inside the main landmark (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<OnboardingTemplate {...base} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<main');
  });

  it('reads the step in words as the value of the bar and hides the visible copy (WCAG 4.1.2)', () => {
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

  it('leaves the back button out on the first step and calls the named one when present (WCAG 4.1.2)', () => {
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

  it('renders no form without onSubmit, and the banner and tab title when given (WCAG 2.4.2)', () => {
    const { container } = render(
      <OnboardingTemplate {...base} banner={<p>Banner</p>} documentTitle="Goal · Product" />,
    );
    expect(container.querySelector('form')).toBeNull();
    expect(screen.getByText('Banner').closest('[data-slot="banner"]')).not.toBeNull();
    expect(document.title).toBe('Goal · Product');
  });

  it('adds the part of a step split in screens to the words and advances the bar by it', () => {
    const progress = {
      ...base.progress,
      step: 11,
      label: 'Step 11 of 12',
      subStep: { current: 2, total: 5, label: 'Part 2 of 5' },
    };
    render(<OnboardingTemplate {...base} progress={progress} />);
    const bar = screen.getByRole('progressbar', { name: 'Onboarding progress' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 11 of 12 · Part 2 of 5');
    expect(bar).toHaveAttribute('aria-valuenow', '10.4');
    expect(screen.getByText('Step 11 of 12 · Part 2 of 5', { selector: 'span' })).toBeVisible();
  });

  it('computes the progress of a step in parts, clamping the part to its range', () => {
    const progress = { ...base.progress, step: 3, total: 5 };
    expect(onboardingProgressValue(progress)).toBe(3);
    const part = (current: number, total: number) =>
      onboardingProgressValue({ ...progress, subStep: { current, total, label: '' } });
    expect(part(1, 4)).toBe(2.25);
    expect(part(4, 4)).toBe(3);
    expect(part(0, 4)).toBe(2.25);
    expect(part(9, 4)).toBe(3);
    expect(part(1, 1)).toBe(3);
  });

  it('fits the window and scrolls only its column (WCAG 1.4.10)', () => {
    const { container } = render(<OnboardingTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('h-dvh', 'overflow-hidden');
    expect(container.querySelector('[data-slot="scroll"]')).toContainElement(
      screen.getByRole('progressbar'),
    );
  });

  it('keeps the controls closer on a phone', () => {
    const { container } = render(<OnboardingTemplate {...base} />);
    expect(container.querySelector('[data-slot="content"]')).toHaveClass('gap-4', '@tablet:gap-5');
  });

  it('gives the main landmark the id of the skip link (WCAG 2.4.1)', () => {
    render(<OnboardingTemplate {...base} mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { level: 1 }));
  });
});
