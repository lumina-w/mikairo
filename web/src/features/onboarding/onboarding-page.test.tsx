import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { OnboardingPage } from '@/features/onboarding/onboarding-page';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

function renderStep(route: string) {
  return renderUi(
    <Routes>
      <Route path="/welcome/:step" element={<OnboardingPage />} />
    </Routes>,
    { route },
  );
}

describe('onboarding first habit step', () => {
  it('shows the redesign notice and lets the step be skipped', async () => {
    renderStep('/welcome/first-habit');
    expect(
      await screen.findByText(
        'Los hábitos tienen reglas nuevas. Esta pantalla vuelve pronto con ellas.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /CSV/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Saltar' })).toHaveAttribute(
      'href',
      '/welcome/calendar',
    );
  });

  it('sends an unknown or numbered step to the named first step', async () => {
    renderStep('/welcome/2');
    expect(await screen.findByText('Paso 1 de 3')).toBeInTheDocument();
  });
});
