import { TimeInput } from '@/shared/ui/atoms/input';

export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
      {label}
      <TimeInput value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
