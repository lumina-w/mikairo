import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Eyebrow, SectionTitle } from '../atoms/page-primitives';
import { Inline, Stack } from '../atoms/layout';
import { SupportingText } from '../atoms/text';

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  headingId?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  headingId,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <header className={cn('mk-page-header', className)} {...props}>
      <Stack gap="2">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <SectionTitle className="mk-page-header__title" id={headingId} level={1} size="section">
          {title}
        </SectionTitle>
        {description ? <SupportingText>{description}</SupportingText> : null}
      </Stack>
      {actions ? <Inline className="mk-page-header__actions">{actions}</Inline> : null}
    </header>
  );
}
