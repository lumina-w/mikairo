import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CalendarBlockCard } from '@/components/molecules/calendar-block-card';

const base = {
  end: '2026-12-16T17:00:00Z',
  locale: 'en-US',
  start: '2026-12-16T13:00:00Z',
  timeZone: 'America/Bogota',
  title: 'Writing',
};

describe('CalendarBlockCard', () => {
  it('shows the time range in the person time zone, the title and the habits', () => {
    render(<CalendarBlockCard {...base} habits="Deep work · Write 500 words" />);
    expect(screen.getByText(/^8:00.*12:00.*PM$/)).toBeInTheDocument();
    expect(screen.getByText('Writing')).toBeInTheDocument();
    expect(screen.getByText('Deep work · Write 500 words')).toBeInTheDocument();
  });

  it('says a block in progress in words, in a pill (WCAG 1.4.1)', () => {
    const { container } = render(<CalendarBlockCard {...base} live liveLabel="Now" />);
    expect(screen.getByText('Now').closest('[data-tone]')).toHaveAttribute('data-tone', 'info');
    expect(container.querySelector('[data-slot="calendar-block-card"]')).toHaveAttribute(
      'data-live',
    );
  });

  it('draws the border of a block in progress in the colour of its pill, beside its words (WCAG 1.4.1)', () => {
    const { container, rerender } = render(<CalendarBlockCard {...base} live liveLabel="Now" />);
    const card = container.firstElementChild;
    expect(card).toHaveClass('border', 'border-info-text');
    expect(card).not.toHaveClass('border-border');
    expect(screen.getByText('Now')).toBeInTheDocument();
    rerender(<CalendarBlockCard {...base} />);
    expect(card).toHaveClass('border', 'border-border');
    expect(card).not.toHaveClass('border-info-text');
  });

  it('places the action at the end and renders as a list item in a list (WCAG 1.3.1)', () => {
    render(
      <ul>
        <CalendarBlockCard
          {...base}
          as="li"
          action={<button type="button">Start session</button>}
        />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toContainElement(
      screen.getByRole('button', { name: 'Start session' }),
    );
  });

  it('puts the action under the text below a 360 px card, and the title over more lines (WCAG 1.4.10)', () => {
    const { container } = render(
      <CalendarBlockCard {...base} action={<button type="button">Start session</button>} />,
    );
    expect(container.firstElementChild).toHaveClass('@container');
    expect(container.querySelector('[data-slot="calendar-block-card"]')).toHaveClass(
      'flex-col',
      '@compact:flex-row',
    );
    expect(screen.getByText('Writing')).toHaveClass('break-words');
  });

  it('reads the title, the habits and then the time (WCAG 1.3.2)', () => {
    const { container } = render(<CalendarBlockCard {...base} habits="Deep work" />);
    expect(container.textContent).toMatch(/^Writing.*Deep work.*8:00/);
  });

  it('says its notice in words after the time, beside a decorative icon, and keeps the action (WCAG 1.4.1)', () => {
    const { container, rerender } = render(
      <CalendarBlockCard
        {...base}
        notice="Overlaps with Team meeting"
        action={<button type="button">Start session</button>}
      />,
    );
    const notice = container.querySelector('[data-part="notice"]');
    expect(notice).toHaveTextContent('Overlaps with Team meeting');
    expect(notice?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.textContent).toMatch(/^Writing.*8:00.*Overlaps with Team meeting/);
    expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled();
    rerender(<CalendarBlockCard {...base} />);
    expect(container.querySelector('[data-part="notice"]')).toBeNull();
  });

  it('opens the detail from the title, a button named by it (WCAG 2.1.1)', async () => {
    const onTitleClick = vi.fn();
    render(<CalendarBlockCard {...base} onTitleClick={onTitleClick} titleHint="See the detail" />);
    const title = screen.getByRole('button', { name: 'Writing' });
    expect(title).toHaveAccessibleDescription('See the detail');
    await userEvent.click(title);
    expect(onTitleClick).toHaveBeenCalledOnce();
  });
});
