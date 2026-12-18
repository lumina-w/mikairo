import { useId, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Radio } from '@/shared/ui/atoms/radio';

/** Selectable card with a radio (Inputs: RadioCard), min height 64 px. Group them in a fieldset or radiogroup. */
export function RadioCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  icon,
  disabled,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-16 cursor-pointer items-start gap-3 rounded-card bg-surface p-3.5 transition-colors duration-micro ease-kairo',
        checked ? 'border-2 border-primary' : 'border border-border hover:bg-sunken',
        disabled && 'cursor-not-allowed opacity-45',
      )}
    >
      <Radio
        id={id}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-0.5"
      />
      {icon ? <span className="flex-none text-ink-2">{icon}</span> : null}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-md font-semibold text-ink">{title}</span>
        {description ? <span className="text-caption text-ink-2">{description}</span> : null}
      </span>
    </label>
  );
}
