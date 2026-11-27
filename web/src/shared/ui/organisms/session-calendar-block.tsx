import { Switch } from '@/shared/ui/atoms/switch';

export function SessionCalendarBlock({
  timeLabel,
  title,
  linkLabel,
  linked,
  onLinkedChange,
}: {
  timeLabel: string;
  title: string;
  linkLabel: string;
  linked: boolean;
  onLinkedChange: (checked: boolean) => void;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4">
      <p className="text-xs font-semibold text-info-text">{timeLabel}</p>
      <p className="text-md font-semibold text-ink">{title}</p>
      <div className="flex items-center justify-between gap-3">
        <span id="link-block" className="text-sm text-ink">
          {linkLabel}
        </span>
        <Switch aria-labelledby="link-block" checked={linked} onCheckedChange={onLinkedChange} />
      </div>
    </section>
  );
}
