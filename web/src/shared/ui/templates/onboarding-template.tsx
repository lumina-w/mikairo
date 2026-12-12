import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { Logo } from '@/shared/ui/atoms/logo';

/** Onboarding frame (responsive spec: Onboarding): centered card up to 560 px with the step indicator and skip. */
export function OnboardingTemplate({
  step,
  total = 3,
  title,
  subtitle,
  skipTo,
  children,
}: {
  step: number;
  total?: number;
  title: string;
  subtitle?: ReactNode;
  skipTo?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation('onboarding');
  return (
    <div className="flex min-h-dvh flex-col items-center bg-bg px-4 py-6 md:justify-center md:py-12">
      <title>{t('common:pageTitle', { page: title })}</title>
      <main
        id="main"
        className="flex w-full max-w-140 flex-col gap-6 md:rounded-sheet md:border md:border-border md:bg-surface md:px-10 md:py-8"
      >
        <div className="flex items-center justify-between gap-3">
          <Logo size={24} />
          {skipTo ? (
            <Link
              to={skipTo}
              className="inline-flex min-h-tap items-center rounded-control px-3 text-sm font-semibold text-primary-text hover:bg-primary-soft"
            >
              {t('stepper.skip')}
            </Link>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <ol className="flex gap-1.5" aria-label={t('stepper.step', { current: step, total })}>
              {Array.from({ length: total }, (_, i) => (
                <li
                  key={i}
                  aria-current={i + 1 === step ? 'step' : undefined}
                  className={cn(
                    'h-1.5 w-8 rounded-full',
                    i + 1 <= step ? 'bg-primary' : 'bg-track',
                  )}
                />
              ))}
            </ol>
            <span className="text-xs font-medium text-ink-2">
              {t('stepper.step', { current: step, total })}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
          {subtitle ? <p className="text-md text-ink-2">{subtitle}</p> : null}
        </div>
        {children}
      </main>
    </div>
  );
}
