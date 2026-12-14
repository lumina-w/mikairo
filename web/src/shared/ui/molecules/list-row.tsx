import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/cn';

export type ListRowIconTone =
  'neutral' | 'primary' | 'success' | 'gold' | 'info' | 'ember' | 'danger';

const iconTones: Record<ListRowIconTone, string> = {
  neutral: 'bg-sunken text-ink-2',
  primary: 'bg-primary-soft text-primary-soft-text',
  success: 'bg-success-soft text-success-text',
  gold: 'bg-gold-soft text-gold-text',
  info: 'bg-info-soft text-info-text',
  ember: 'bg-ember-soft text-ember-text',
  danger: 'bg-danger-soft text-danger-text',
};

interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  /** Tone of the icon tile (design rows tint it by meaning); `danger` rows always use the danger tone. */
  iconTone?: ListRowIconTone;
  /** Value shown on the right (e.g. "Español"). */
  value?: ReactNode;
  /** Control on the right (switch, button, badge). */
  trailing?: ReactNode;
  to?: string;
  /** Runs before navigating (rows with `to`), e.g. to mark a notice as read. */
  onNavigate?: () => void;
  onClick?: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/** Settings-style row (15 px title, optional icon tile, value or control, chevron when it navigates). */
export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'neutral',
  value,
  trailing,
  to,
  onNavigate,
  onClick,
  disabled = false,
  danger = false,
}: ListRowProps) {
  const content = (
    <>
      {icon ? (
        <span
          className={cn(
            'flex size-9 flex-none items-center justify-center rounded-control',
            iconTones[danger ? 'danger' : iconTone],
          )}
        >
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('text-md font-medium', danger ? 'text-danger-text' : 'text-ink')}>
          {title}
        </span>
        {subtitle ? <span className="text-caption text-ink-2">{subtitle}</span> : null}
      </span>
      {value ? <span className="flex-none text-sm text-ink-2">{value}</span> : null}
      {trailing}
      {to ? (
        <ChevronRight
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="flex-none text-ink-3"
        />
      ) : null}
    </>
  );
  const base = 'flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5';
  return to ? (
    <Link
      to={to}
      onClick={onNavigate}
      className={cn(
        base,
        'hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
      )}
    >
      {content}
    </Link>
  ) : onClick ? (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        base,
        'text-left hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-60',
      )}
    >
      {content}
    </button>
  ) : (
    <div className={base}>{content}</div>
  );
}

/** Grouped list section with a title (settings, archive, history). */
export function ListSection({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      {title ? (
        <h2 className="px-1 text-caption font-semibold tracking-wide text-ink-2 uppercase">
          {title}
        </h2>
      ) : null}
      <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {children}
      </div>
      {footer ? <p className="px-1 text-xs text-ink-2">{footer}</p> : null}
    </section>
  );
}

/** Empty and loading messages inside a list section. */
export function ListMessage({ children }: { children: ReactNode }) {
  return <p className="px-3.5 py-4 text-sm text-ink-2">{children}</p>;
}
