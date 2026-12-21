import { CircleAlert, CircleCheck, Download, Hourglass, RefreshCw } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { Link } from '@/components/atoms/link/link';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type ExportStatus = 'failed' | 'idle' | 'pending' | 'ready';
export type ExportStatusCardHeadingLevel = 2 | 3;

/** Export runs on a press, or is blocked with a reason, such as being offline. */
export type ExportStatusCardDisabledProps =
  | { exportDisabled?: false; exportDisabledReason?: never }
  | {
      /** Blocks the export button, such as while offline; it then needs `exportDisabledReason`. */
      exportDisabled: true;
      /** Why the export cannot start, such as "You are offline. Connect to export." */
      exportDisabledReason: string;
    };

/** What each state shows and does. */
export type ExportStatusCardStateProps =
  | {
      /** No archive: the card offers the export. */
      status: 'idle';
      /** Names the action that queues the archive, such as "Export my data". */
      exportLabel: string;
      /** Runs on the export action. */
      onExport: () => void;
      downloadLabel?: never;
      href?: never;
      statusLabel?: never;
    }
  | {
      /** The archive is being prepared: the card shows it and offers nothing. */
      status: 'pending';
      /** Says the state, such as "Preparing". */
      statusLabel: string;
      downloadLabel?: never;
      exportLabel?: never;
      href?: never;
      onExport?: never;
    }
  | {
      /** The archive is ready: the card links to it. */
      status: 'ready';
      /** Names the download, such as "Download the archive". */
      downloadLabel: string;
      /** The archive's link, valid for 72 hours. */
      href: string;
      /** Says the state, such as "Ready". */
      statusLabel: string;
      exportLabel?: never;
      onExport?: never;
    }
  | {
      /** The archive could not be made: the card offers to try again. */
      status: 'failed';
      /** Names the action that tries again, such as "Try again". */
      exportLabel: string;
      /** Runs on the retry action. */
      onExport: () => void;
      /** Says the state, such as "Failed". */
      statusLabel: string;
      downloadLabel?: never;
      href?: never;
    };

export type ExportStatusCardProps = ExportStatusCardStateProps &
  ExportStatusCardDisabledProps & {
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /**
     * What the state means, in one or two sentences, such as "We will email you when it is
     * ready." or "ZIP, 2.4 MB. The link works until 24 December, 18:00."
     */
    detail: string;
    /** The level of the title: `3` under the page's `h2`, `2` when the cards are its sections. */
    headingLevel?: ExportStatusCardHeadingLevel;
    /** The card's heading, such as "Your data". */
    title: string;
  };

const pills: Record<
  Exclude<ExportStatus, 'idle'>,
  { icon: typeof Hourglass; tone: StatusPillTone }
> = {
  failed: { icon: CircleAlert, tone: 'danger' },
  pending: { icon: Hourglass, tone: 'info' },
  ready: { icon: CircleCheck, tone: 'success' },
};

/**
 * The export of the person's data in Settings › Privacy: it offers the export, says while the
 * archive is prepared, links to it once ready and offers to try again when it failed. The state
 * and its detail are a polite live region, so the change to ready is announced.
 */
export function ExportStatusCard({
  className,
  detail,
  exportDisabled,
  exportDisabledReason,
  headingLevel = 3,
  title,
  ...state
}: ExportStatusCardProps) {
  const titleId = useId();
  const blocked = exportDisabled
    ? { disabled: true as const, disabledReason: exportDisabledReason }
    : {};
  return (
    <Card
      as="section"
      aria-labelledby={titleId}
      padding="md"
      data-status={state.status}
      className={cn('flex min-w-0 flex-col gap-3', className)}
    >
      <div role="status" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="title">
            {title}
          </Text>
          {state.status !== 'idle' && (
            <StatusPill icon={pills[state.status].icon} tone={pills[state.status].tone}>
              {state.statusLabel}
            </StatusPill>
          )}
        </div>
        <Text variant="bodySm" tone="muted">
          {detail}
        </Text>
      </div>
      {state.status === 'ready' && (
        <Link href={state.href} download variant="standalone">
          {state.downloadLabel}
        </Link>
      )}
      {(state.status === 'idle' || state.status === 'failed') && (
        <div>
          <Button
            variant="secondary"
            icon={state.status === 'idle' ? Download : RefreshCw}
            onClick={state.onExport}
            {...blocked}
          >
            {state.exportLabel}
          </Button>
        </div>
      )}
    </Card>
  );
}
