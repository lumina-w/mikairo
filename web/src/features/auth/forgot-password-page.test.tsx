import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

it('enables "Enviar enlace" only with a complete, valid email', async () => {
  mockSession.signedIn = false;
  const { user } = renderUi(<ForgotPasswordPage />, { route: '/forgot-password' });
  const email = await screen.findByRole('textbox', { name: /^Correo/ });
  const submit = () => screen.getByRole('button', { name: 'Enviar enlace' });
  expect(submit()).toHaveAttribute('aria-disabled', 'true');
  expect(submit()).toHaveAccessibleDescription('Escribe un correo válido para recibir el enlace.');
  await user.type(email, 'ana@example');
  expect(submit()).toHaveAttribute('aria-disabled', 'true');
  await user.type(email, '.com');
  expect(submit()).not.toHaveAttribute('aria-disabled');
  await user.clear(email);
  expect(submit()).toHaveAttribute('aria-disabled', 'true');
  await user.type(email, 'ana@example.com');
  await user.click(submit());
  expect(await screen.findByText(/el enlace ya va en camino/)).toBeInTheDocument();
});
