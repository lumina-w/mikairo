import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HabitCardSkeleton } from '@/components/molecules/habit-card-skeleton';

describe('HabitCardSkeleton', () => {
  it('is hidden from assistive technology as a whole', () => {
    const { container } = render(<HabitCardSkeleton />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws the circle, the two lines, the pill and the progress bar, all still', () => {
    const { container } = render(<HabitCardSkeleton />);
    const shapes = container.querySelectorAll('[data-shape]');
    expect(shapes).toHaveLength(5);
    expect(container.querySelector('[data-shape="circle"]')).not.toBeNull();
    shapes.forEach((shape) => expect(shape.className).not.toMatch(/animate-/));
  });
});
