import { Checkbox } from '@/shared/ui/atoms/checkbox';

export function CheckboxListRow({
  title,
  subtitle,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  subtitle: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-14 items-center gap-3 px-3.5 py-2.5">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-md font-medium text-ink">{title}</span>
        <span className="block text-caption text-ink-2">{subtitle}</span>
      </span>
    </label>
  );
}
