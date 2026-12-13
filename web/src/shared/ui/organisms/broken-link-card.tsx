import { CalendarX2 } from 'lucide-react';
import { Button } from '@/shared/ui/atoms/button';

export function BrokenLinkCard({
  id,
  title,
  body,
  relinkLabel,
  freeLabel,
  archiveLabel,
  disabled,
  updating,
  archiving,
  onRelink,
  onFree,
  onArchive,
}: {
  id: string;
  title: string;
  body: string;
  relinkLabel: string;
  freeLabel: string;
  archiveLabel: string;
  disabled: boolean;
  updating: boolean;
  archiving: boolean;
  onRelink: () => void;
  onFree: () => void;
  onArchive: () => void;
}) {
  return (
    <section
      role="status"
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-card bg-warning-soft px-3.5 py-3"
    >
      <div className="flex items-start gap-3">
        <CalendarX2
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-0.5 flex-none text-warning-text"
        />
        <div className="min-w-0 text-sm text-ink">
          <h2 id={id} className="font-semibold">
            {title}
          </h2>
          <p>{body}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size={40} disabled={disabled} onClick={onRelink}>
          {relinkLabel}
        </Button>
        <Button
          size={40}
          variant="secondary"
          disabled={disabled}
          loading={updating}
          onClick={onFree}
        >
          {freeLabel}
        </Button>
        <Button
          size={40}
          variant="ghost"
          disabled={disabled}
          loading={archiving}
          onClick={onArchive}
        >
          {archiveLabel}
        </Button>
      </div>
    </section>
  );
}
