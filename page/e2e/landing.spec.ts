import { expect, test } from '@playwright/test';
import { acceptNoCookies, stubAnalytics } from '@e2e/helpers';

const WAITLIST = '/#lista-espera';
const WAITLIST_FORM = 'https://forms.gle/iwtG1UefpFyMf36N7';
/** Same site built with the lead API configured (see playwright.config.ts). */
const LEAD_SITE = 'http://page.mikairo.localhost:4322/';

test.beforeEach(async ({ page }) => {
  await stubAnalytics(page);
  await acceptNoCookies(page);
});

test('Spanish home renders the hero and every section', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Mi Kairo/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu calendario dice lo que planeas.');
  for (const id of ['como-funciona', 'beneficios', 'lo-que-viene', 'preguntas', 'por-que-kairo']) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
});

test('every waitlist CTA links to the waitlist section', async ({ page }) => {
  await page.goto('/');
  const ctas = page.locator('a[data-cta]:not([data-cta^="pricing_"], [data-cta="waitlist"])');
  expect(await ctas.count()).toBeGreaterThanOrEqual(5);
  for (const cta of await ctas.all()) {
    await expect(cta).toHaveAttribute('href', WAITLIST);
    await expect(cta).not.toHaveAttribute('target', '_blank');
  }
});

test('waitlist opens the external form while the lead API is not configured', async ({ page }) => {
  for (const home of ['/', '/en/']) {
    await page.goto(home);
    const link = page.locator('#lista-espera a[data-cta="waitlist"]');
    await expect(link).toHaveAttribute('href', WAITLIST_FORM);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(page.locator('[data-lead-form]')).toHaveCount(0);
  }
});

test('waitlist collects the approved fields when the lead API is configured', async ({ page }) => {
  await page.goto(LEAD_SITE);
  const form = page.locator('[data-lead-form]');
  await expect(form.locator('[name="name"]')).toBeAttached();
  await expect(form.locator('[name="email"]')).toHaveAttribute('required');
  await expect(form.locator('[name="consent"]')).toHaveAttribute('required');
  await expect(form.locator('[name="message"]')).not.toHaveAttribute('required');
  await expect(form.getByRole('button')).toBeEnabled();
  await expect(page.locator('#lista-espera a[data-cta="waitlist"]')).toHaveCount(0);
});

test('waitlist submits the common fields to the configured API', async ({ page }) => {
  await page.goto(LEAD_SITE);
  const form = page.locator('[data-lead-form]');
  await form.evaluate((element: HTMLFormElement) => {
    element.dataset.origin = location.origin;
    const token = document.createElement('input');
    token.name = 'cf-turnstile-response';
    token.value = 'test';
    element.append(token);
    window.fetch = async (_input, init) => {
      element.dataset.sent = String(init?.body);
      return new Response('{}', { status: 201 });
    };
  });
  await form.locator('[name="name"]').fill('Example');
  await form.locator('[name="email"]').fill('person@example.test');
  await form.locator('[name="message"]').fill('Question');
  await form.locator('[name="consent"]').check();
  await form.getByRole('button').click();
  await expect(form.locator('[data-lead-status]')).toHaveText('Tu solicitud fue enviada.');
  const sent = JSON.parse((await form.getAttribute('data-sent')) ?? '{}');
  expect(sent).toMatchObject({
    name: 'Example',
    email: 'person@example.test',
    message: 'Question',
    consent: true,
    locale: 'es-CO',
  });
  expect(sent.submission_id).toBeTruthy();
});

test('language switch links to the equivalent page', async ({ page }) => {
  await page.goto('/');
  await page.locator('header').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your calendar shows what you plan.');

  await page.goto('/habeas-data/');
  await page.locator('header').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/data-protection\/$/);
});

test('theme toggle switches and persists the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.locator('header').getByRole('button', { name: 'Activar modo oscuro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('header').getByRole('button', { name: 'Activar modo claro' })).toBeVisible();
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('FAQ opens one answer at a time', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: '¿Cuánto cuesta?' });
  const second = page.getByRole('button', { name: '¿Necesito conectar mi calendario?' });
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('No. Es opcional y solo se necesita para las sesiones de enfoque.')).toBeVisible();
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'false');
});

test('footer has the contact links of the design', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'contact@luminaw.co' })).toHaveAttribute(
    'href',
    'mailto:contact@luminaw.co',
  );
  await expect(footer.getByRole('link', { name: '+57 310 828 3088' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/573108283088\?text=Hola%2C/,
  );
  await expect(footer.getByRole('link', { name: 'Habeas Data' }).first()).toHaveAttribute('href', '/habeas-data/');
});

test('serves the 404 page for unknown routes', async ({ page }) => {
  const response = await page.goto('/no-existe/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No encontramos esta página.');
});

for (const [path, locale] of [
  ['/', 'es'],
  ['/en/', 'en'],
] as const) {
  test(`${locale} home shares its large card`, async ({ page, request }) => {
    await page.goto(path);
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(image).toMatch(new RegExp(`/social-card-${locale}\\.png$`));
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image ?? '');
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /.+/);
    const response = await request.get(new URL(image ?? '').pathname);
    expect(response.headers()['content-type']).toBe('image/png');
  });
}
