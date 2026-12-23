import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  type PasswordRequirement,
  PasswordRequirements,
} from '@/components/molecules/password-requirements';

const statusLabels = { failed: 'Not met', met: 'Met', pending: 'Not met yet' };
const rules = (number: PasswordRequirement['status']): PasswordRequirement[] => [
  { id: 'length', label: 'At least 8 characters', status: 'met' },
  { id: 'number', label: 'One number', status: number },
];

describe('PasswordRequirements', () => {
  it('renders on the server as a polite live list, read without moving focus (WCAG 4.1.3)', () => {
    const html = renderToStaticMarkup(
      <PasswordRequirements requirements={rules('pending')} statusLabels={statusLabels} />,
    );
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('<ul');
  });

  it('reads each rule in a list with its status word, not only its icon and colour (WCAG 1.3.1, 1.4.1)', () => {
    render(<PasswordRequirements requirements={rules('pending')} statusLabels={statusLabels} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Met: At least 8 characters');
    expect(items[1]).toHaveTextContent('Not met yet: One number');
    expect(items[0]?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('gives each status its own icon shape (WCAG 1.4.1)', () => {
    const shapes = (['pending', 'met', 'failed'] as const).map((status) => {
      const { container, unmount } = render(
        <PasswordRequirements requirements={rules(status)} statusLabels={statusLabels} />,
      );
      const shape = container.querySelectorAll('svg')[1]?.getAttribute('class');
      unmount();
      return shape;
    });
    expect(new Set(shapes).size).toBe(3);
  });

  it('updates a rule in place as its status changes', () => {
    const { rerender } = render(
      <PasswordRequirements requirements={rules('pending')} statusLabels={statusLabels} />,
    );
    rerender(<PasswordRequirements requirements={rules('met')} statusLabels={statusLabels} />);
    expect(screen.getByText('One number').closest('li')).toHaveAttribute('data-status', 'met');
    rerender(<PasswordRequirements requirements={rules('failed')} statusLabels={statusLabels} />);
    const failed = screen.getByText('One number').closest('li');
    expect(failed).toHaveAttribute('data-status', 'failed');
    expect(failed).toHaveTextContent('Not met: One number');
    expect(failed?.firstElementChild).toHaveClass('text-danger-text');
  });

  it('shows every rule before the person types (WCAG 3.3.2)', () => {
    const pending: PasswordRequirement[] = [
      { id: 'length', label: 'At least 8 characters', status: 'pending' },
      { id: 'number', label: 'One number', status: 'pending' },
    ];
    render(<PasswordRequirements requirements={pending} statusLabels={statusLabels} />);
    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Not met yet: At least 8 characters',
      'Not met yet: One number',
    ]);
    for (const item of items) expect(item).toBeVisible();
  });
});
