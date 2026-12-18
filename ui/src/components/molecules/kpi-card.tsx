import type { LucideIcon } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../atoms/icon';
import { IconBadge } from '../atoms/indicators';
import { Card } from '../atoms/surfaces';

export interface KpiCardProps extends HTMLAttributes<HTMLDivElement> {
  label: ReactNode;
  value: ReactNode;
  icon?: LucideIcon;
  detail?: ReactNode;
  tone?: 'neutral' | 'primary' | 'success' | 'warning';
}

export function KpiCard({
  label,
  value,
  icon,
  detail,
  tone = 'neutral',
  className,
  ...props
}: KpiCardProps) {
  return (
    <Card className={cn('mk-kpi-card', `mk-kpi-card--${tone}`, className)} {...props}>
      <span className="mk-kpi-card__label">
        {icon ? (
          <IconBadge className="mk-kpi-card__badge" tone={tone === 'warning' ? 'gold' : tone}>
            <Icon icon={icon} size="sm" />
          </IconBadge>
        ) : null}
        {label}
      </span>
      <span className="mk-kpi-card__value">{value}</span>
      {detail ? <span className="mk-kpi-card__detail">{detail}</span> : null}
    </Card>
  );
}
