import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  Info,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/atoms/button';

export type BannerVariant = 'offline' | 'info' | 'success' | 'error' | 'warning';

const variants: Record<
  BannerVariant,
  { bg: string; icon: LucideIcon; iconColor: string; role: 'status' | 'alert' }
> = {
  offline: {
    bg: 'bg-warning-soft',
    icon: CloudOff,
    iconColor: 'text-warning-text',
    role: 'status',
  },
  warning: {
    bg: 'bg-warning-soft',
    icon: AlertCircle,
    iconColor: 'text-warning-text',
    role: 'status',
  },
  info: { bg: 'bg-info-soft', icon: Info, iconColor: 'text-info-text', role: 'status' },
  success: {
    bg: 'bg-success-soft',
    icon: CheckCircle2,
    iconColor: 'text-success-text',
    role: 'status',
  },
  error: { bg: 'bg-danger-soft', icon: AlertCircle, iconColor: 'text-danger-text', role: 'alert' },
};

/** Inline banner (Feedback: Banner). Body text is always `text-ink`; the icon takes the variant color. */
export function Banner({
  variant,
  title,
  children,
  action,
  icon,
  className,
}: {
  variant: BannerVariant;
  title?: ReactNode;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
  icon?: LucideIcon;
  className?: string;
}) {
  const config = variants[variant];
  const Icon = icon ?? config.icon;
  return (
    <div
      role={config.role}
      className={cn(
        'flex flex-wrap items-start gap-3 rounded-card px-3.5 py-3',
        config.bg,
        className,
      )}
    >
      <Icon
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
        className={cn('mt-0.5 flex-none', config.iconColor)}
      />
      <div className="min-w-0 flex-1 text-sm text-ink">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action ? (
        <Button variant="secondary" size={40} onClick={action.onClick} className="flex-none">
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

/** "Report ready" banner: a full-width button with a chart tile and a chevron. */
export function ActionBanner({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-card bg-primary-soft px-3.5 py-3 text-left hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="flex size-10 flex-none items-center justify-center rounded-control bg-surface text-primary-text">
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-md font-semibold text-ink">{title}</span>
        {description ? <span className="block text-caption text-ink-2">{description}</span> : null}
      </span>
      <ChevronRight
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
        className="flex-none text-primary-soft-text"
      />
    </button>
  );
}
