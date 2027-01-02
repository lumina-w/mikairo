import { EXAMPLE_NOW, expect, test } from '@e2e/fixtures';
import { busyToday, start, timedToday } from '@e2e/no-scroll';
import type { Page } from '@playwright/test';

/**
 * No dialog or sheet scrolls, in both languages: 360x640 in the mobile project and 1280x720 in the
 * desktop one. What does not fit goes in parts, and each one is checked. The habit and goal forms
 * have specs of their own.
 */

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';
const GOAL = '/goals/7e6d5c4b-3a29-4180-9f6e-5d4c3b2a1908';
/** The plan of a monthly goal and a day of its month: once it ends it takes no more tasks. */
const RUNNING_PLAN = '/goals/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d?tab=plan';
const RUNNING_NOW = new Date('2026-12-10T15:00:00Z');

const dialogOf = (page: Page) => page.locator('[role=dialog]:visible, [role=alertdialog]:visible');
const press = (name: RegExp) => (page: Page) =>
  page.getByRole('main').getByRole('button', { name }).first().click();
/** A row of Settings, a link or a button. */
const row = (name: RegExp) => (page: Page) =>
  page.getByRole('main').getByText(name).filter({ visible: true }).last().click();

/** Each dialog by its address and, when it has none, what opens it. */
const DIALOGS: readonly [name: string, path: string, open?: (page: Page) => Promise<void>][] = [
  ['habit filters', '/habits', press(/^(Filtrar|Filter)$/)],
  ['log', '/today', press(/^(Registrar|Log) Drink water/)],
  ['habit detail', '/today', press(/^Drink water$/)],
  ['task detail', '/today', press(/^Pedir tres cotizaciones$/)],
  ['measure detail', '/today', press(/^Ganar masa muscular$/)],
  ['saving', '/today', press(/^(Aportar a|Contribute to) Guitar/)],
  ['close goal', GOAL, press(/^(Cerrar meta|Close goal)$/)],
  ['reading', `${GOAL}?tab=metrics`, press(/^(Añadir valor|Add (a )?value)/)],
  ['task', RUNNING_PLAN, press(/^(Añadir tarea|Add task)$/)],
  ['routine list', `${GOAL}?tab=plan`, press(/^(Añadir lista|Add a list)$/)],
  ['vision', '/vision/edit'],
  [
    'vision with a cover',
    '/vision/edit?year=2027',
    async (page) => {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /^(Añadir imagen|Add image)$/ }).click();
      await (await chooser).setFiles('public/brands/icon-192.png');
      await page.getByRole('button', { name: /^(Cambiar imagen|Change image)$/ }).waitFor();
    },
  ],
  ['vision filters', '/vision', press(/^(Filtrar|Filter)$/)],
  [
    'objective summary',
    '/vision?year=2027&view=board',
    (page) => page.getByRole('main').getByRole('link', { name: 'Comprar una guitarra' }).click(),
  ],
  ['objective', `${GUITAR}/edit`],
  [
    'new image of an objective',
    GUITAR,
    async (page) => {
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /^(Añadir imagen|Add image)$/ }).click();
      await (await chooser).setFiles('public/brands/icon-192.png');
      await page.getByRole('dialog', { name: /^(Añadir imagen|Add image)$/ }).waitFor();
    },
  ],
  [
    'cover of a new objective',
    '/vision/objectives/new?year=2027',
    async (page) => {
      const dialog = page.getByRole('dialog', { name: /^(Nuevo objetivo|New objective)$/ });
      const next = dialog.getByRole('button', { name: /^(Siguiente|Next)$/ });
      await dialog.getByRole('textbox', { name: /^(Título|Title)/ }).fill('Viajar');
      await dialog.getByRole('combobox', { name: /(Área|Area)/ }).click();
      await page.getByRole('option').first().click();
      await next.click();
      await dialog.getByRole('radio', { name: /^Material/ }).check({ force: true });
      await next.click();
      // A phone asks the model in a part of its own.
      if ((page.viewportSize()?.width ?? 0) < 768) await next.click();
      const add = dialog.getByRole('button', { name: /^(Añadir imagen|Add image)$/ });
      const chooser = page.waitForEvent('filechooser');
      await add.click();
      await (await chooser).setFiles('public/brands/icon-192.png');
      // A phone asks its title and its description in the next part.
      await dialog.getByRole('button', { name: /^(Cambiar imagen|Change image)$/ }).waitFor();
    },
  ],
  ['checkpoint', GUITAR, press(/^(Añadir objetivo de un periodo|Add an objective of a period)$/)],
  ['profile', '/settings/profile'],
  ['answers', '/settings', row(/^(Mis respuestas|My answers)$/)],
  ['preferences', '/settings', row(/^(Preferencias|Preferences)$/)],
  ['app', '/settings/app'],
  ['password', '/settings/security', press(/^(Cambiar contraseña|Change password)$/)],
  ['delete account', '/settings/security?delete=1'],
  ['notifications', '/notifications'],
  ['movement detail', '/shop?tab=history', press(/(Objetivo cumplido|Target met)/)],
  ['protect today', '/shop', press(/^(Proteger|Protect)$/)],
  ['buy a shield', '/shop', press(/^(Comprar|Buy)$/)],
  [
    'shield detail',
    '/shop?tab=history',
    async (page) => {
      await page.getByRole('combobox', { name: /^(Mostrar|Show)$/ }).click();
      await page.getByRole('option', { name: /^(Protectores|Shields)$/ }).click();
      await press(/(Usado|Used)/)(page);
    },
  ],
];

async function fits(page: Page, screen: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  // Past the opening animation, longer in the sheets of a phone, and any late layout.
  await page.waitForTimeout(300);
  await dialogOf(page)
    .last()
    .evaluate((dialog) =>
      Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)),
    );
  const past = await dialogOf(page)
    .last()
    .evaluate((dialog) =>
      Math.max(
        dialog.getBoundingClientRect().bottom - window.innerHeight,
        // The open list of a dropdown scrolls by design: it shows at most 288 px of its options.
        ...[dialog, ...dialog.querySelectorAll(':not([role=listbox])')]
          .filter((item) => /auto|scroll/.test(getComputedStyle(item).overflowY))
          .map((item) =>
            Math.max(item.scrollHeight - item.clientHeight, item.scrollWidth - item.clientWidth),
          ),
      ),
    );
  expect.soft(past, screen).toBeLessThanOrEqual(1);
}

/** Checks the dialog in each of its parts. */
async function fitsInEveryPart(page: Page, screen: string): Promise<void> {
  const next = dialogOf(page)
    .last()
    .getByRole('button', { name: /^(Parte siguiente|Next part)$/ });
  for (let part = 1; part < 12; part += 1) {
    await fits(page, `${screen}, part ${String(part)}`);
    if ((await next.count()) === 0 || (await next.getAttribute('aria-disabled')) === 'true') return;
    await next.click();
  }
}

test.beforeEach(async ({ page }, info) => {
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 360, height: 640 } : { width: 1280, height: 720 },
  );
});

for (const lang of ['es', 'en'] as const) {
  for (const [name, path, open] of DIALOGS)
    test(`the ${name} dialog fits ${lang}`, async ({ page }) => {
      if (path === '/today') await page.clock.setFixedTime(EXAMPLE_NOW);
      if (path === RUNNING_PLAN) await page.clock.setFixedTime(RUNNING_NOW);
      await start(page, lang);
      await page.goto(path);
      await open?.(page);
      await dialogOf(page).last().waitFor();
      await fitsInEveryPart(page, name);
      const edit = dialogOf(page)
        .last()
        .getByRole('button', { name: /^(Editar|Edit)$/ });
      if (await edit.count()) {
        await edit.click();
        await fitsInEveryPart(page, `${name}, editing`);
      }
      const tabs = dialogOf(page).last().getByRole('tab');
      for (let index = 1; index < (await tabs.count()); index += 1) {
        await tabs.nth(index).click();
        await fitsInEveryPart(page, `${name}, tab ${String(index + 1)}`);
      }
    });

  test(`the stopwatch over Today fits and stays on the page ${lang}`, async ({ page }) => {
    await start(page, lang, { responses: timedToday });
    await page.goto('/today');
    await press(/^(Cronómetro|Stopwatch): Leer$/)(page);
    const dialog = dialogOf(page).last();
    await dialog.getByRole('button', { name: /^(Iniciar|Start)$/ }).click();
    await dialog.getByRole('button', { name: /^(Pausar|Pause)$/ }).waitFor();
    await fitsInEveryPart(page, 'stopwatch');
    await dialog.getByRole('button', { name: /^(Terminar|Finish).*/ }).click();
    const save = dialogOf(page).getByRole('button', { name: /^(Guardar|Save|Registrar|Log).*/ });
    await save.waitFor();
    await fitsInEveryPart(page, 'stopwatch, log');
    await save.click();
    await expect(dialogOf(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/today$/);
  });

  test(`the log time dialog fits in both steps ${lang}`, async ({ page }) => {
    await start(page, lang, { responses: timedToday });
    await page.goto('/stopwatch');
    await press(/^(Registrar tiempo|Log time)$/)(page);
    const dialog = dialogOf(page).last();
    await dialog.waitFor();
    await fitsInEveryPart(page, 'log time, habit');
    await dialog.getByRole('combobox', { name: /^(Hábito a medir|Habit to time)/ }).click();
    await page.getByRole('option').first().click();
    await dialog.getByRole('radio', { name: /^(Ya lo hice|Already done)$/ }).click();
    await dialog.getByRole('button', { name: /^(Siguiente|Next)$/ }).click();
    await dialog.getByRole('textbox', { name: /^(Minutos a registrar|Minutes to log)/ }).waitFor();
    await fitsInEveryPart(page, 'log time, minutes');
  });

  test(`a focus session over Today fits in every step ${lang}`, async ({ page }) => {
    await start(page, lang, { responses: timedToday });
    await page.goto('/today');
    await press(/^(Empezar enfoque|Start session|Start focus): Escribir$/)(page);
    const dialog = dialogOf(page).last();
    const begin = dialog.locator('button[type=submit]');
    await dialog.getByRole('button', { name: /^(Cambiar|Change)$/ }).waitFor();
    // A plan makes every step longer.
    await dialog.getByRole('button', { name: /^(Añadir del backlog|Add from backlog)$/ }).click();
    const sheet = page.getByRole('dialog', { name: /^(Añadir del backlog|Add from backlog)$/ });
    await sheet.getByRole('checkbox').nth(1).check();
    await sheet.getByRole('checkbox').first().check();
    await sheet.getByRole('button', { name: /^(Añadir 2|Add 2) / }).click();
    await expect(sheet).toHaveCount(0);
    await fitsInEveryPart(page, 'session, prepare');
    await begin.click();
    await dialog.getByRole('timer').waitFor();
    // The timer and its buttons stay together, in the first part.
    await expect(dialog.getByRole('button', { name: /^(Pausar|Pause)$/ })).toBeVisible();
    await fitsInEveryPart(page, 'session, focus');
    await dialog.getByRole('button', { name: /^(Cerrar|Close)$/ }).click();
    await press(/^(Ver sesión en curso|View .*session): Escribir$/)(page);
    await dialog.getByRole('button', { name: /^(Terminar sesión|End session|Finish.*)$/ }).click();
    await dialog
      .getByText(/^(Sesión interrumpida|Session interrupted|Interrupted session)$/)
      .first()
      .waitFor();
    await fitsInEveryPart(page, 'session, summary');
    await begin.click();
    await expect(dialogOf(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/today$/);
  });

  test(`a busy Today closes and opens its areas and its filters fit ${lang}`, async ({ page }) => {
    await start(page, lang, { responses: busyToday });
    await page.goto('/today');
    const cards = page.getByRole('main').getByRole('heading', { name: /^Caminar/ });
    // The areas hold every habit, with no limit; the person closes and opens them.
    await expect(cards).toHaveCount(14);
    await press(/^(Colapsar todo|Collapse all)/)(page);
    await expect(cards).toHaveCount(0);
    await press(/^(Expandir todo|Expand all)/)(page);
    await expect(cards).toHaveCount(14);
    await press(/^(Filtrar y organizar|Filter and organize)/)(page);
    const dialog = dialogOf(page).last();
    await dialog.waitFor();
    // Every dropdown shows at once: the filters and how to group and sort.
    await expect(dialog.getByRole('combobox')).toHaveCount(5);
    await expect(dialog.getByRole('button', { name: /^(Parte siguiente|Next part)$/ })).toHaveCount(
      0,
    );
    await fits(page, 'today filters');
    await dialog.getByRole('combobox', { name: /^(Área|Area)$/ }).click();
    await page.getByRole('option').nth(1).click();
    await page.getByRole('option').nth(2).click();
    await fits(page, 'today filters, choosing areas');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /^(Aplicar|Apply)$/ }).click();
    await expect(
      page.getByRole('list', { name: /^(Filtros activos|Active filters)$/ }).getByRole('listitem'),
    ).toHaveCount(2);
  });

  for (const type of [/^Material/, /^(Experiencia o logro|Experience or achievement)/])
    test(`every part of a new objective fits ${lang} ${type.source}`, async ({ page }) => {
      await start(page, lang);
      await page.goto('/vision/objectives/new?year=2027');
      const dialog = dialogOf(page).last();
      const submit = dialog.locator('button[type=submit]');
      await dialog.waitFor();
      for (let part = 1; part < 14; part += 1) {
        const area = dialog.getByRole('combobox', { name: /(Área|Area)/ });
        if (await area.count()) {
          await area.click();
          await page.getByRole('option').first().click();
        }
        const kind = dialog.getByRole('radio', { name: type });
        if (await kind.count()) await kind.check({ force: true });
        for (const field of await dialog.locator('input[required], textarea[required]').all()) {
          const role = await field.getAttribute('type');
          if (role !== 'radio' && !(await field.inputValue()))
            await field.fill(role === 'number' ? '1000' : 'Viajar');
        }
        const step = await dialog.getByRole('group').first().getAttribute('aria-label');
        await fitsInEveryPart(page, `new objective, ${String(step)}`);
        if (/^(Guardar|Save)/.test((await submit.textContent()) ?? '')) return;
        await submit.click();
      }
    });

  test(`a new savings plan fits ${lang}`, async ({ page }) => {
    await start(page, lang);
    await page.goto(GUITAR);
    await press(/^(Crear plan de ahorro|Create a savings plan)$/)(page);
    const submit = dialogOf(page).locator('button[type=submit]');
    await dialogOf(page).getByRole('textbox').first().fill('Guitarra');
    for (const step of ['money', 'when', 'summary']) {
      if (step === 'summary')
        await dialogOf(page).getByRole('checkbox').waitFor({ state: 'attached' });
      await fitsInEveryPart(page, `savings plan, ${step}`);
      if (step !== 'summary') await submit.click();
    }
  });

  test(`the report filters fit ${lang}`, async ({ page }) => {
    await start(page, lang);
    await page.goto('/reports');
    await press(/^(Filtrar|Filter)$/)(page);
    await fitsInEveryPart(page, 'report filters');
  });

  for (const [type, label] of [
    ['material', /^Material/],
    ['measurable', /^(Medible|Measurable)/],
    ['achievement', /^(Experiencia o logro|Experience or achievement)/],
  ] as const)
    test(`a new ${type} objective fits ${lang}`, async ({ page }) => {
      await start(page, lang);
      await page.goto('/vision/objectives/new?year=2027');
      const dialog = dialogOf(page);
      const submit = dialog.locator('button[type=submit]');
      await dialog.getByRole('textbox').first().fill('Viajar a la costa');
      await dialog.getByRole('combobox').first().click();
      await page.getByRole('option').last().click();
      const choice = dialog.getByRole('radio', { name: label });
      for (let index = 1; index < 15; index += 1) {
        if (await choice.isVisible()) await choice.click();
        const units = dialog.getByRole('combobox');
        const numbers = await dialog.getByRole('spinbutton').all();
        for (const [position, field] of numbers.entries())
          if ((await field.inputValue()) === '')
            await field.fill(numbers.length === 1 ? '5' : String(position + 1));
        for (const field of await dialog.getByRole('textbox').all())
          if ((await field.inputValue()) === '' && (await field.isEditable()))
            await field.fill('Mar');
        if ((await submit.getAttribute('aria-disabled')) === 'true' && (await units.count())) {
          await units.first().click();
          await page.getByRole('option').first().click();
        }
        await fits(page, `${type}, page ${String(index)}`);
        if (await submit.locator('.lucide-check').count()) return;
        await expect(submit).not.toHaveAttribute('aria-disabled', 'true');
        await submit.click();
      }
      throw new Error('The form has no last page');
    });
}
