import { Check, Circle } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export function PasswordRequirements({
  label,
  rules,
}: {
  label: string;
  rules: { key: string; ok: boolean; label: string }[];
}) {
  return (
    <ul id="password-rules" aria-label={label} className="flex flex-col gap-1">
      {rules.map((rule) => (
        <li
          key={rule.key}
          className={cn(
            'flex items-center gap-1.5 text-xs',
            rule.ok ? 'text-success-text' : 'text-ink-2',
          )}
        >
          {rule.ok ? (
            <Check size={14} strokeWidth={2} aria-hidden="true" />
          ) : (
            <Circle size={14} strokeWidth={1.75} aria-hidden="true" />
          )}
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
