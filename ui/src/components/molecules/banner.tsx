import { AlertCircle, CheckCircle2, Info, type LucideIcon } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../atoms/icon';

export type BannerTone = 'info' | 'success' | 'warning' | 'error';

const defaultIcons: Record<BannerTone, LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  error: AlertCircle,
};

export interface BannerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  tone?: BannerTone;
  title?: ReactNode;
  icon?: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
}

export function Banner({
  tone = 'info',
  title,
  icon,
  children,
  action,
  className,
  ...props
}: BannerProps) {
  return (
    <div
      className={cn('mk-banner', `mk-banner--${tone}`, className)}
      role={tone === 'error' ? 'alert' : 'status'}
      {...props}
    >
      <Icon className="mk-banner__icon" icon={icon ?? defaultIcons[tone]} size="md" />
      <div className="mk-banner__content">
        {title ? <p className="mk-banner__title">{title}</p> : null}
        <div className="mk-banner__body">{children}</div>
      </div>
      {action ? <div className="mk-banner__action">{action}</div> : null}
    </div>
  );
}
