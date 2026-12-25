import { Banner, Button, OnboardingTemplate } from '@mikairo/ui';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { ReactNode, SubmitEventHandler } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { env } from '@/app/env/env';
import { busy } from '@/features/auth/field-copy';
import { previousStep, STEP_IDS, type StepId } from '@/features/onboarding/steps';
import { useOnline } from '@/shared/hooks/use-online';

export interface StepFrameProps {
  /** Replaces the Continue button, such as the calendar's two answers. */
  actions?: ReactNode;
  /** Replaces the offline and failed save banners, such as the habit form's own. */
  banner?: ReactNode;
  children: ReactNode;
  /** A failed save, shown with its retry. */
  failed?: boolean;
  hasPassword: boolean;
  /** Replaces going to the previous step, such as going back to the previous part of a step. */
  onBack?: () => void;
  /** Runs Continue; the step saves and moves on. */
  onContinue?: () => void;
  saving?: boolean;
  step: StepId;
  /** The part of a step split in several screens, from 1. */
  subStep?: { current: number; total: number };
  subtitle?: string;
  title: string;
  /** Whether the answer is complete, so Continue can run. */
  valid?: boolean;
  /** Why Continue is disabled, when the step knows better than "answer the question". */
  invalidReason?: string;
}

/**
 * The library's OnboardingTemplate with what every step shares: the progress, the back button,
 * the tab title, the offline notice, the failed save banner and the Continue button.
 */
export function StepFrame({
  actions,
  banner: ownBanner,
  children,
  failed = false,
  hasPassword,
  onBack,
  onContinue,
  saving = false,
  step,
  subStep,
  subtitle,
  title,
  valid = true,
  invalidReason,
}: StepFrameProps) {
  const { t } = useTranslation(['onboarding', 'common']);
  const navigate = useNavigate();
  const online = useOnline();
  const index = STEP_IDS.indexOf(step) + 1;
  const previous = previousStep(step, hasPassword);
  const ready = valid && online;
  const submit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    if (ready && !saving) onContinue?.();
  };
  const banner = ownBanner ? (
    ownBanner
  ) : !online ? (
    <Banner
      tone="info"
      title={t('errors.offlineTitle')}
      dismissLabel={t('actions.dismiss')}
      action={null}
    >
      {t('errors.offline')}
    </Banner>
  ) : failed ? (
    <Banner
      tone="error"
      title={t('errors.saveTitle')}
      dismissLabel={t('actions.dismiss')}
      action={
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onContinue}>
          {t('actions.retry')}
        </Button>
      }
    >
      {t('errors.saveBody')}
    </Banner>
  ) : undefined;
  return (
    <OnboardingTemplate
      mainId="main"
      productName={env.appName}
      tagline={t('common:app.tagline')}
      documentTitle={t('common:pageTitle', { page: title })}
      title={title}
      subtitle={subtitle}
      banner={banner}
      progress={{
        step: index,
        total: STEP_IDS.length,
        label: t('progress.step', { current: index, total: STEP_IDS.length }),
        name: t('progress.name'),
        ...(subStep && subStep.total > 1
          ? { subStep: { ...subStep, label: t('progress.part', subStep) } }
          : {}),
      }}
      back={
        onBack
          ? { label: t('actions.back'), onBack }
          : previous
            ? { label: t('actions.back'), onBack: () => void navigate(`/welcome/${previous}`) }
            : undefined
      }
      onSubmit={onContinue ? submit : undefined}
      actions={
        actions ?? (
          <Button
            type="submit"
            icon={ArrowRight}
            fullWidth
            {...(ready
              ? busy(saving, t('actions.saving'))
              : {
                  disabled: true,
                  disabledReason: online
                    ? (invalidReason ?? t('actions.answerFirst'))
                    : t('errors.offline'),
                })}
          >
            {t('actions.continue')}
          </Button>
        )
      }
    >
      {children}
    </OnboardingTemplate>
  );
}
