import { describe, expect, it } from 'vitest';
import { cn } from '../src/lib/cn';

describe('cn', () => {
  it('lets the last class of a group win', () => {
    expect(cn('px-3', 'px-4')).toBe('px-4');
    expect(cn('bg-action', 'bg-danger-strong')).toBe('bg-danger-strong');
  });

  it('knows the theme keys of the library', () => {
    expect(cn('text-caption', 'text-sm')).toBe('text-sm');
    expect(cn('rounded-control', 'rounded-card')).toBe('rounded-card');
    expect(cn('h-control-md', 'h-control-lg')).toBe('h-control-lg');
    expect(cn('gap-inline', 'gap-stack')).toBe('gap-stack');
    expect(cn('shadow-sm', 'shadow-float')).toBe('shadow-float');
    expect(cn('text-style-body', 'text-style-label')).toBe('text-style-label');
  });

  it('keeps a size and a color of the same prefix', () => {
    expect(cn('text-caption', 'text-fg-muted')).toBe('text-caption text-fg-muted');
  });

  it('drops falsy values', () => {
    expect(cn('px-3', false, null, undefined, 'py-2')).toBe('px-3 py-2');
  });
});
