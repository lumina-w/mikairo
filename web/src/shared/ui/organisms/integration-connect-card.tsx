import { CalendarDays } from 'lucide-react';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';

export function IntegrationConnectCard({
  title,
  description,
  actionLabel,
  error,
  loading,
  onConnect,
}: {
  title: string;
  description: string;
  actionLabel: string;
  error?: string;
  loading?: boolean;
  onConnect: () => void;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-10 flex-none items-center justify-center rounded-control bg-info-soft text-info-text">
          <CalendarDays size={20} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-md font-semibold text-ink">{title}</h2>
          <p className="text-sm text-ink-2">{description}</p>
        </div>
      </div>
      {error ? <Banner variant="error">{error}</Banner> : null}
      <Button loading={loading} onClick={onConnect}>
        {actionLabel}
      </Button>
    </section>
  );
}
