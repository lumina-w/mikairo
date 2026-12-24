import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HorizonCard } from '@/components/organisms/horizon-card';

const base = {
  compliance: { text: '84 % of 90 % needed', threshold: 90, value: 84 },
  dates: '1 Dec to 30 Dec',
  result: 'open' as const,
  resultLabel: 'In progress',
  title: '30 day horizon',
};

describe('HorizonCard', () => {
  it('is a region named by its title, with the result, the dates and the detail (WCAG 1.3.1)', () => {
    render(<HorizonCard {...base} detail="Day 21 of 30" />);
    const region = screen.getByRole('region', { name: '30 day horizon' });
    expect(region).toHaveTextContent('1 Dec to 30 Dec');
    expect(region).toHaveTextContent('Day 21 of 30');
    expect(screen.getByRole('heading', { level: 2, name: '30 day horizon' })).toBeInTheDocument();
    expect(screen.getByText('In progress').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'info',
    );
  });

  it('draws the compliance on a bar with the threshold and says it in words (WCAG 4.1.2)', () => {
    render(<HorizonCard {...base} />);
    const bar = screen.getByRole('progressbar', { name: '30 day horizon' });
    expect(bar).toHaveAttribute('aria-valuenow', '84');
    expect(bar).toHaveAttribute('aria-valuetext', '84 % of 90 % needed');
    expect(screen.getByText('84 % of 90 % needed')).toBeInTheDocument();
  });

  it('shows no bar for a dropped horizon', () => {
    render(
      <HorizonCard
        {...base}
        compliance={undefined}
        headingLevel={3}
        result="dropped"
        resultLabel="Dropped"
      />,
    );
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
  });

  it('places the offer the product passes after an approved horizon', () => {
    render(
      <HorizonCard
        {...base}
        offer={<button type="button">Archive habit</button>}
        result="approved"
        resultLabel="Approved"
      />,
    );
    expect(screen.getByRole('region')).toContainElement(
      screen.getByRole('button', { name: 'Archive habit' }),
    );
  });

  it('says the result and the compliance in words, not by colour alone (WCAG 1.4.1)', () => {
    render(<HorizonCard {...base} result="failed" resultLabel="Failed" />);
    expect(screen.getByText('Failed').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'warning',
    );
    expect(screen.getByText('84 % of 90 % needed')).toHaveAttribute('data-part', 'compliance');
  });
});
