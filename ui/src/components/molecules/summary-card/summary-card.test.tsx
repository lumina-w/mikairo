import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TrendingUp } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SummaryCard } from '@/components/molecules/summary-card';

describe('SummaryCard', () => {
  it('renders on the server as a section named by its heading', () => {
    const html = renderToStaticMarkup(
      <SummaryCard icon={TrendingUp} title="Your level" value="Beginner" />,
    );
    expect(html).toContain('<section');
    expect(html).toContain('<h3');
    expect(html).toContain('aria-labelledby');
  });

  it('is a region named by its title, with the value and the detail (WCAG 1.3.1)', () => {
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        detail="Start with one habit"
      />,
    );
    const region = screen.getByRole('region', { name: 'Your level' });
    expect(screen.getByRole('heading', { level: 3, name: 'Your level' })).toBeInTheDocument();
    expect(region).toHaveTextContent('Beginner');
    expect(region).toHaveTextContent('Start with one habit');
  });

  it('takes a level 2 heading and renders as a list item', () => {
    render(
      <ul>
        <SummaryCard
          as="li"
          headingLevel={2}
          icon={TrendingUp}
          title="Your level"
          value="Beginner"
        />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Your level' })).toBeInTheDocument();
  });

  it('renders a link action with its full name, starting with its visible label (WCAG 2.4.6, 2.5.3)', () => {
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        action={{ label: 'Change level', ariaLabel: 'Change level: your level', href: '#level' }}
      />,
    );
    const link = screen.getByRole('link', { name: 'Change level: your level' });
    expect(link).toHaveAttribute('href', '#level');
    expect(link).toHaveTextContent('Change level');
    expect('Change level: your level'.startsWith(link.textContent ?? '')).toBe(true);
  });

  it('renders a button action that acts in place', async () => {
    const onClick = vi.fn();
    render(
      <SummaryCard
        icon={TrendingUp}
        title="Your level"
        value="Beginner"
        action={{ label: 'Change level', onClick }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Change level' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('draws skeletons while loading, marks itself busy and hides the action (WCAG 4.1.2)', () => {
    const { container } = render(
      <SummaryCard
        loading
        icon={TrendingUp}
        title="Your level"
        detail=""
        action={{ label: 'Change level', href: '#level' }}
      />,
    );
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-shape="line"]')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Your level' })).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('takes the sunken tone', () => {
    render(<SummaryCard tone="sunken" icon={TrendingUp} title="Your level" value="Beginner" />);
    expect(screen.getByRole('region', { name: 'Your level' })).toHaveAttribute(
      'data-tone',
      'sunken',
    );
  });
});
