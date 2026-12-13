import type { InputHTMLAttributes, ReactNode, Ref } from 'react';
import { Checkbox } from '@/shared/ui/atoms/checkbox';

export function CheckboxField({
  children,
  control,
  invalid,
  describedBy,
}: {
  children: ReactNode;
  control: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { ref?: Ref<HTMLInputElement> };
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <label className="flex items-start gap-3 text-sm text-ink">
      <Checkbox
        className="mt-0.5"
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        {...control}
      />
      <span>{children}</span>
    </label>
  );
}
