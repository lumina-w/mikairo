import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Chip } from '../atoms/chip';

export interface SegmentOption<Value extends string> {
  value: Value;
  label: ReactNode;
}

export interface SegmentedControlProps<Value extends string> {
  label: string;
  options: readonly SegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<Value>) {
  return (
    <div aria-label={label} className={cn('mk-segmented-control', className)} role="group">
      {options.map((option) => (
        <Chip
          className="mk-segmented-control__option"
          key={option.value}
          onClick={() => onChange(option.value)}
          selected={option.value === value}
          size="sm"
        >
          {option.label}
        </Chip>
      ))}
    </div>
  );
}
