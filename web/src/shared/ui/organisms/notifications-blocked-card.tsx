import { Button } from '@/shared/ui/atoms/button';
import { NotificationsBlockedIllustration } from '@/shared/ui/atoms/svg.gen';

export function NotificationsBlockedCard({
  title,
  body,
  steps,
  reloadLabel,
  onReload,
}: {
  title: string;
  body: string;
  steps: string[];
  reloadLabel: string;
  onReload: () => void;
}) {
  return (
    <section className="flex flex-col items-start gap-3 rounded-card bg-warning-soft p-4">
      <NotificationsBlockedIllustration className="size-16" />
      <h2 className="text-md font-semibold text-ink">{title}</h2>
      <p className="text-sm text-ink">{body}</p>
      <ol className="flex flex-col gap-1 text-sm text-ink">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <Button variant="secondary" size={40} onClick={onReload}>
        {reloadLabel}
      </Button>
    </section>
  );
}
