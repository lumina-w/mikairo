import { render, screen } from '@testing-library/react';
import { Bell } from 'lucide-react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Button } from '@/components/atoms/button';
import { ErrorTemplate } from '@/components/templates/error-template';
import { InterstitialTemplate } from '@/components/templates/interstitial-template';
import { OnboardingTemplate } from '@/components/templates/onboarding-template';
import { SteppedFormTemplate } from '@/components/templates/stepped-form-template';
import { stretchedActions } from '@/lib/actions';

const states = {
  idle: <Button icon={Bell}>Create</Button>,
  loading: (
    <Button icon={Bell} loading loadingReason="Saving">
      Create
    </Button>
  ),
  disabled: (
    <Button icon={Bell} disabled disabledReason="Offline">
      Create
    </Button>
  ),
};
const page = { productName: 'Product', tagline: 'Small habits.', title: 'Title' };
const progress = { step: 1, total: 2, label: 'Step 1 of 2', name: 'Progress' };
const columns: Record<string, (actions: ReactNode) => ReactNode> = {
  ErrorTemplate: (actions) => <ErrorTemplate {...page} icon={Bell} body="Body" actions={actions} />,
  InterstitialTemplate: (actions) => (
    <InterstitialTemplate {...page} subtitle="Subtitle" actions={actions} />
  ),
  OnboardingTemplate: (actions) => (
    <OnboardingTemplate {...page} progress={progress} actions={actions}>
      Options
    </OnboardingTemplate>
  ),
  SteppedFormTemplate: (actions) => (
    <SteppedFormTemplate
      title="Title"
      progress={progress}
      close={{ label: 'Close', onClose: () => undefined }}
      onSubmit={() => undefined}
      actions={actions}
    >
      Fields
    </SteppedFormTemplate>
  ),
};

describe('stretchedActions', () => {
  it.each(Object.entries(columns))(
    'stretches the button of %s in every state, with or without its tooltip',
    (_name, column) => {
      const { rerender } = render(column(states.idle));
      const slot = screen.getByRole('button', { name: 'Create' }).parentElement;
      expect(slot).toHaveClass(stretchedActions);
      for (const state of [states.loading, states.disabled]) {
        rerender(column(state));
        const wrapper = screen.getByRole('button', { name: 'Create' }).parentElement;
        expect(wrapper).toHaveAttribute('data-tooltip-trigger');
        expect(wrapper?.parentElement).toBe(slot);
      }
    },
  );
});
