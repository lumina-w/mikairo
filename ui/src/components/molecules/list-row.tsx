import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from '../atoms/icon';
import { IconBadge } from '../atoms/indicators';

interface ListRowContentProps {
  title: ReactNode;
  description?: ReactNode;
  leadingIcon?: LucideIcon;
  trailing?: ReactNode;
  showChevron?: boolean;
  className?: string;
}

function ListRowContent({
  title,
  description,
  leadingIcon,
  trailing,
  showChevron,
}: ListRowContentProps) {
  return (
    <>
      {leadingIcon ? (
        <IconBadge className="mk-list-row__badge">
          <Icon icon={leadingIcon} size="md" />
        </IconBadge>
      ) : null}
      <span className="mk-list-row__content">
        <span className="mk-list-row__title">{title}</span>
        {description ? <span className="mk-list-row__description">{description}</span> : null}
      </span>
      {trailing ? <span className="mk-list-row__trailing">{trailing}</span> : null}
      {showChevron ? <Icon className="mk-list-row__chevron" icon={ChevronRight} size="sm" /> : null}
    </>
  );
}

export type LinkListRowProps = ListRowContentProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'title'> & {
    href: string;
  };

export function LinkListRow({
  title,
  description,
  leadingIcon,
  trailing,
  showChevron = true,
  className,
  ...props
}: LinkListRowProps) {
  return (
    <a className={cn('mk-list-row', 'mk-list-row--interactive', className)} {...props}>
      <ListRowContent
        title={title}
        description={description}
        leadingIcon={leadingIcon}
        trailing={trailing}
        showChevron={showChevron}
      />
    </a>
  );
}

export type ButtonListRowProps = ListRowContentProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'>;

export function ButtonListRow({
  title,
  description,
  leadingIcon,
  trailing,
  showChevron = false,
  className,
  type = 'button',
  ...props
}: ButtonListRowProps) {
  return (
    <button
      className={cn('mk-list-row', 'mk-list-row--interactive', className)}
      type={type}
      {...props}
    >
      <ListRowContent
        title={title}
        description={description}
        leadingIcon={leadingIcon}
        trailing={trailing}
        showChevron={showChevron}
      />
    </button>
  );
}

export type StaticListRowProps = ListRowContentProps &
  Omit<HTMLAttributes<HTMLDivElement>, 'title'>;

export function StaticListRow({
  title,
  description,
  leadingIcon,
  trailing,
  className,
  ...props
}: StaticListRowProps) {
  return (
    <div className={cn('mk-list-row', className)} {...props}>
      <ListRowContent
        title={title}
        description={description}
        leadingIcon={leadingIcon}
        trailing={trailing}
      />
    </div>
  );
}
