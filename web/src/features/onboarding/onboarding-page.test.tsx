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
  it('offers every rule of a habit: unit, minimum, target and period', async () => {
    const { user } = renderStep('/welcome/first-habit');

    expect(await screen.findByLabelText('Unidad')).toBeInTheDocument();
    expect(screen.getByLabelText('Mínimo')).toBeInTheDocument();
    expect(screen.getByLabelText('Objetivo')).toBeInTheDocument();
    expect(screen.getByText('Días específicos')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Semanal' }));
    expect(screen.getByText('X veces por periodo')).toBeInTheDocument();
    expect(screen.queryByText('Días específicos')).not.toBeInTheDocument();
  });

  it('sends an unknown or numbered step to the named first step', async () => {
    renderStep('/welcome/2');
    expect(await screen.findByText('Paso 1 de 3')).toBeInTheDocument();
  });
});
