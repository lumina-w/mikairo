import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stack } from '@/shared/ui/atoms/stack';

describe('Stack', () => {
  it('applies spacing and width constraints together', () => {
    render(
      <Stack gap="4" minWidth width="medium">
        Content
      </Stack>,
    );
    expect(screen.getByText('Content')).toHaveClass(
      'flex',
      'flex-col',
      'gap-4',
      'min-w-0',
      'max-w-2xl',
    );
  });
});
