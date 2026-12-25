import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  LimitProposalCard,
  type LimitProposalCardProps,
} from '@/components/molecules/limit-proposal-card';

const base = {
  title: 'Lower the limit of Smoking?',
  periodStart: '2026-12-14',
  periodLabel: (date: string) => `Week of ${date} approved`,
  currentLimit: 5,
  proposedLimit: 3,
  currentLabel: 'Current limit',
  proposedLabel: 'Proposed',
  locale: 'en-US',
  acceptLabel: 'Lower to 3',
  dismissLabel: 'Not now',
  onAccept: () => undefined,
  onDismiss: () => undefined,
} satisfies LimitProposalCardProps;

describe('LimitProposalCard', () => {
  it('is a region named by its title, a heading of level 3 by default (WCAG 1.3.1)', () => {
    render(<LimitProposalCard {...base} />);
    const region = screen.getByRole('region', { name: 'Lower the limit of Smoking?' });
    expect(region.tagName).toBe('SECTION');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'Lower the limit of Smoking?',
    );
  });

  it('takes the heading level from headingLevel', () => {
    render(<LimitProposalCard {...base} headingLevel="h2" />);
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it('shows the approved week in a time element, formatted in the locale', () => {
    render(<LimitProposalCard {...base} />);
    const week = screen.getByText('Week of Dec 14 approved');
    expect(week.tagName).toBe('TIME');
    expect(week).toHaveAttribute('dateTime', '2026-12-14');
  });

  it('keeps the date of the week whatever the time zone of the runtime', () => {
    render(<LimitProposalCard {...base} periodStart="2026-12-14T00:00:00Z" locale="es-CO" />);
    const date = new Intl.DateTimeFormat('es-CO', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2026, 11, 14)));
    expect(screen.getByText(`Week of ${date} approved`)).toHaveAttribute('dateTime', '2026-12-14');
  });

  it('pairs each limit with its term, so no limit is named by colour (WCAG 1.4.1)', () => {
    render(<LimitProposalCard {...base} />);
    const terms = screen.getAllByRole('term');
    const values = screen.getAllByRole('definition');
    expect(terms.map((term) => term.textContent)).toEqual(['Current limit', 'Proposed']);
    expect(values.map((value) => value.textContent)).toEqual(['5', '3']);
  });

  it('lays the current and the proposed limit in two equal columns, the arrow between them', () => {
    const { container } = render(<LimitProposalCard {...base} />);
    const limits = container.querySelector('[data-part="limits"]');
    expect(limits?.className.split(' ')).toEqual(
      expect.arrayContaining(['grid', 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]']),
    );
    expect([...(limits?.children ?? [])].map((child) => child.tagName)).toEqual([
      'DL',
      'svg',
      'DL',
    ]);
  });

  it('writes the limits with formatLimit and the locale', () => {
    render(
      <LimitProposalCard
        {...base}
        locale="de-DE"
        currentLimit={1500}
        proposedLimit={1250.5}
        formatLimit={(text, value) => `${text} ml (${value})`}
      />,
    );
    const values = screen.getAllByRole('definition');
    expect(values.map((value) => value.textContent)).toEqual([
      '1.500 ml (1500)',
      '1.250,5 ml (1250.5)',
    ]);
  });

  it('shows the description only when given', () => {
    const { rerender } = render(<LimitProposalCard {...base} />);
    expect(screen.queryByText(/applies from next week/)).toBeNull();
    rerender(<LimitProposalCard {...base} description="It applies from next week." />);
    expect(screen.getByText('It applies from next week.')).toBeInTheDocument();
  });

  it('runs onAccept and onDismiss from the keyboard and the pointer (WCAG 2.1.1)', async () => {
    const onAccept = vi.fn();
    const onDismiss = vi.fn();
    const user = userEvent.setup();
    render(<LimitProposalCard {...base} onAccept={onAccept} onDismiss={onDismiss} />);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Not now' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Lower to 3' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onAccept).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Lower to 3' }));
    expect(onAccept).toHaveBeenCalledTimes(2);
  });

  it('blocks accepting with a reason and keeps the button focusable (WCAG 4.1.2)', async () => {
    const onAccept = vi.fn();
    const user = userEvent.setup();
    render(
      <LimitProposalCard
        {...base}
        onAccept={onAccept}
        acceptDisabledReason="Available when you are back online"
      />,
    );
    const accept = screen.getByRole('button', { name: 'Lower to 3' });
    expect(accept).toHaveAttribute('aria-disabled', 'true');
    await user.tab();
    await user.tab();
    expect(accept).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.click(accept);
    expect(onAccept).not.toHaveBeenCalled();
    expect(accept).toHaveAccessibleDescription('Available when you are back online');
  });

  it('hides the decorative icon and arrow', () => {
    const { container } = render(<LimitProposalCard {...base} />);
    expect(container.querySelector('[data-part="icon"]')).toHaveAttribute('aria-hidden', 'true');
    const arrow = container.querySelector('[data-part="limits"] > svg');
    expect(arrow).toHaveAttribute('aria-hidden', 'true');
  });

  it('has actions at least 44 px high (WCAG 2.5.8)', () => {
    render(<LimitProposalCard {...base} />);
    for (const button of screen.getAllByRole('button')) expect(button).toHaveClass('h-control-md');
  });
});
