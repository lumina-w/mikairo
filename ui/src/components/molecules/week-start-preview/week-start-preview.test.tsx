import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  WeekStartPreview,
  type WeekStartPreviewProps,
} from '@/components/molecules/week-start-preview';

const props: WeekStartPreviewProps = {
  transition: {
    label: 'Transition week',
    range: 'Monday 14 to Friday 18 December',
    length: '5 days',
    days: ['M', 'T', 'W', 'T', 'F'].map((letter, index) => ({ letter, today: index === 2 })),
  },
  firstWeek: {
    label: 'First new week',
    range: 'Saturday 19 to Friday 25 December',
    length: '7 days',
    days: ['S', 'S', 'M', 'T', 'W', 'T', 'F'].map((letter) => ({ letter })),
  },
  note: 'Weeks that already ended keep their results.',
};

describe('WeekStartPreview', () => {
  it('says each week in words, as a term and its details (WCAG 1.3.1)', () => {
    render(<WeekStartPreview {...props} />);
    const terms = screen.getAllByRole('term');
    expect(terms.map((term) => term.textContent)).toEqual(['Transition week', 'First new week']);
    const details = screen.getAllByRole('definition').map((detail) => detail.textContent);
    expect(details).toEqual([
      'Monday 14 to Friday 18 December',
      '5 days',
      'Saturday 19 to Friday 25 December',
      '7 days',
    ]);
  });

  it('draws one cell per day, hidden from assistive technology, with today marked (WCAG 1.1.1)', () => {
    const { container } = render(<WeekStartPreview {...props} />);
    const strip = container.querySelector('[aria-hidden="true"]');
    expect(strip).not.toBeNull();
    const transition = strip!.querySelector('[data-part="transition"]')!;
    const first = strip!.querySelector('[data-part="first"]')!;
    expect(transition.children).toHaveLength(5);
    expect(first.children).toHaveLength(7);
    expect(transition.children[2]).toHaveAttribute('data-today', 'true');
    expect(within(container).queryByText('M', { ignore: '[aria-hidden] *' })).toBeNull();
  });

  it('tells the weeks apart by name and dates, the swatches only echoing them (WCAG 1.4.1)', () => {
    render(<WeekStartPreview {...props} />);
    for (const term of screen.getAllByRole('term')) {
      expect(term.textContent).not.toBe('');
      expect(term.querySelector('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(screen.getByText('Monday 14 to Friday 18 December')).toBeVisible();
    expect(screen.getByText('Saturday 19 to Friday 25 December')).toBeVisible();
  });

  it('sizes each week by its number of days', () => {
    const { container } = render(<WeekStartPreview {...props} />);
    expect(container.querySelector('[data-part="transition"]')).toHaveStyle({ flexGrow: '5' });
    expect(container.querySelector('[data-part="first"]')).toHaveStyle({ flexGrow: '7' });
  });

  it('adds the note only when given', () => {
    const { rerender } = render(<WeekStartPreview {...props} />);
    expect(screen.getByText('Weeks that already ended keep their results.')).toBeInTheDocument();
    rerender(<WeekStartPreview {...props} note={undefined} />);
    expect(screen.queryByText('Weeks that already ended keep their results.')).toBeNull();
  });
});
