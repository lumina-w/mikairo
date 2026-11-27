import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { cn } from '@/shared/lib/cn';
import { Isotype, Logo } from '@/shared/ui/atoms/logo';

const motif = [0, 1, 2, 4, 3, 1, 4, 2, 0, 3, 4, 4, 2, 1, 3, 4, 0, 2, 4, 3, 1, 4, 3, 2, 4, 1, 0, 3];
const motifTone = [
  'bg-primary-on/10',
  'bg-primary-on/20',
  'bg-primary-on/35',
  'bg-primary-on/55',
  'bg-primary-on/80',
];

/**
 * Auth layout (responsive spec: Auth): one column on mobile, centered at 400
 * px on tablet, and a teal brand panel with the tagline beside the form on
 * desktop.
 */
export function AuthTemplate({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation('common');
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-2">
      <title>{t('pageTitle', { page: title })}</title>
      <aside
        aria-hidden="true"
        className="hidden flex-col justify-between bg-primary p-12 text-primary-on lg:flex"
      >
        <span className="inline-flex items-center gap-2.5">
          <Isotype size={28} variant="on-primary" />
          <span className="font-display text-lg font-bold">{env.appName}</span>
        </span>
        <p className="max-w-md font-display text-5xl leading-[3.5rem] font-bold">
          {t('app.tagline')}
        </p>
        <div className="grid w-fit grid-flow-col grid-rows-4 gap-1.5">
          {motif.map((level, i) => (
            <span key={i} className={cn('size-4 rounded-[3px]', motifTone[level])} />
          ))}
        </div>
      </aside>
      <main id="main" className="flex flex-col items-center justify-center px-6 py-10">
        <div className="flex w-full max-w-100 flex-col gap-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
            {subtitle ? <p className="text-md text-ink-2">{subtitle}</p> : null}
          </div>
          {children}
          {footer ? <div className="text-center text-sm text-ink-2">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
