import type { ReactNode } from 'react';
import { Radio } from '@/shared/ui/atoms/radio';

export function RadioListRow({
  name,
  checked,
  onChange,
  icon,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-tap items-center gap-3 rounded-control px-2 text-sm text-ink hover:bg-sunken">
      <Radio name={name} checked={checked} onChange={onChange} />
      {icon}
      {children}
    </label>
  );
}
