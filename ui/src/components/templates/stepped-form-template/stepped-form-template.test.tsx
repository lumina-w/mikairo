import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SteppedFormTemplate } from '@/components/templates/stepped-form-template';

const base: ComponentProps<typeof SteppedFormTemplate> = {
  actions: <button type="submit">Next</button>,
  children: <input aria-label="Title" />,
  close: { label: 'Close the form', onClose: () => {} },
  onSubmit: (event) => event.preventDefault(),
  progress: { label: 'Step 2 of 7', name: 'Create a habit', step: 2, total: 7 },
  title: 'Name your habit',
};

describe('SteppedFormTemplate', () => {
  it('titles the step as the only h1 and shows the progress of the form (WCAG 1.3.1, 4.1.2)', () => {
    render(<SteppedFormTemplate {...base} subtitle="Give it a short name." />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Name your habit' })).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Create a habit' });
    expect(bar).toHaveAttribute('aria-valuenow', '2');
    expect(bar).toHaveAttribute('aria-valuemax', '7');
    expect(bar).toHaveAttribute('aria-valuetext', 'Step 2 of 7');
    expect(screen.getByText('Give it a short name.')).toBeInTheDocument();
  });

  it('submits the step with Enter in a field and with the action (WCAG 2.1.1)', async () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(<SteppedFormTemplate {...base} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Walk{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('goes back without submitting, and has no back button on the first step (WCAG 2.1.1)', async () => {
    const onBack = vi.fn();
    const onSubmit = vi.fn();
    const { rerender } = render(
      <SteppedFormTemplate {...base} onSubmit={onSubmit} back={{ label: 'Back', onBack }} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<SteppedFormTemplate {...base} />);
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
  });

  it('leaves the form with the named close button (WCAG 4.1.2)', async () => {
    const onClose = vi.fn();
    render(<SteppedFormTemplate {...base} close={{ label: 'Close the form', onClose }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close the form' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps the fields and the back button out of reach while it saves (WCAG 4.1.2)', () => {
    const { container } = render(
      <SteppedFormTemplate {...base} busy back={{ label: 'Back', onBack: () => {} }} />,
    );
    const content = container.querySelector('[data-slot="content"]');
    expect(content).toHaveAttribute('aria-busy', 'true');
    expect(content).toHaveAttribute('inert');
    expect(screen.getByText('Back').closest('[inert]')).not.toBeNull();
  });

  it('names the browser tab after the form (WCAG 2.4.2)', () => {
    render(<SteppedFormTemplate {...base} documentTitle="New habit · Mi Kairo" />);
    expect(document.title).toBe('New habit · Mi Kairo');
  });

  it('shows the banner above the fields (WCAG 1.3.2)', () => {
    render(<SteppedFormTemplate {...base} banner={<div role="status">Offline</div>} />);
    const banner = screen.getByRole('status');
    const field = screen.getByRole('textbox', { name: 'Title' });
    expect(banner.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('fits the window and scrolls only the step, keeping the progress and the footer (WCAG 1.4.10)', () => {
    const { container } = render(<SteppedFormTemplate {...base} />);
    expect(container.firstElementChild).toHaveClass('h-dvh', 'overflow-hidden');
    const step = container.querySelector('[data-slot="scroll"]');
    expect(step).toHaveClass('min-h-0', 'overflow-y-auto', 'scrollbar-brand');
    expect(step).toContainElement(screen.getByRole('textbox', { name: 'Title' }));
    expect(step).not.toContainElement(screen.getByRole('progressbar'));
    expect(step).not.toContainElement(screen.getByRole('button', { name: 'Next' }));
  });
});
