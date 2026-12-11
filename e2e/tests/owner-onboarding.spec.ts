import { expect, test } from '@playwright/test';
import { APPS } from '../support/apps';
import { t } from '../support/i18n';

test('a new owner signs up and creates their box in five steps', async ({ page }) => {
  const stamp = Date.now();
  const boxName = `Box E2E ${stamp}`;
  await page.goto(APPS.admin);
  await page.getByRole('button', { name: t('auth.login.signupLink') }).click();
  await page.getByLabel(t('auth.signup.fullName')).fill('Rosa Benítez');
  await page.getByLabel('Email').fill(`owner-${stamp}@e2e.guaranix.test`);
  await page.getByLabel('Contraseña').fill('una frase larga y segura');
  await page.getByRole('button', { name: t('auth.signup.submit') }).click();

  // 1. Business type: the Paraguayan CrossFit template.
  await expect(page.getByText(t('onboarding.stepCount', { current: 1, total: 5 }))).toBeVisible();
  await page.getByRole('radio', { name: /Box de CrossFit/ }).click();
  // 2. Details.
  await page.getByLabel(t('onboarding.details.name')).fill(boxName);
  await page.getByRole('button', { name: t('onboarding.next') }).click();
  // 3. Schedule and 4. plans come from the template.
  await expect(page.getByText(t('onboarding.stepCount', { current: 3, total: 5 }))).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.next') }).click();
  await expect(page.getByText(t('onboarding.stepCount', { current: 4, total: 5 }))).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.next') }).click();
  // 5. Review.
  await expect(page.getByRole('heading', { name: boxName })).toBeVisible();
  await expect(page.getByText(t('onboarding.review.allGood'))).toBeVisible();
  await page.getByRole('button', { name: t('onboarding.review.create') }).click();

  await expect(
    page.getByRole('heading', { name: t('admin.home.greeting', { name: 'Rosa' }) }),
  ).toBeVisible();
  await expect(page.getByText(boxName).first()).toBeVisible();
});

test('a gym owner signs up with gym wording and without the WOD', async ({ page }) => {
  const stamp = Date.now();
  const gymName = `Gimnasio E2E ${stamp}`;
  await page.goto(APPS.admin);
  await page.getByRole('button', { name: t('auth.login.signupLink') }).click();
  await page.getByLabel(t('auth.signup.fullName')).fill('Hugo Duarte');
  await page.getByLabel('Email').fill(`gym-${stamp}@e2e.guaranix.test`);
  await page.getByLabel('Contraseña').fill('una frase larga y segura');
  await page.getByRole('button', { name: t('auth.signup.submit') }).click();

  await page
    .getByRole('radio', { name: new RegExp(t('onboarding.type.options.gym.title')) })
    .click();
  // From here on the steps say "gimnasio", like the panel will.
  await page.getByLabel('Nombre del gimnasio').fill(gymName);
  await expect(page.getByText(t('onboarding.details.name'))).toBeHidden();
  for (const step of [3, 4]) {
    await page.getByRole('button', { name: t('onboarding.next') }).click();
    await expect(
      page.getByText(t('onboarding.stepCount', { current: step, total: 5 })),
    ).toBeVisible();
  }
  await page.getByRole('button', { name: t('onboarding.next') }).click();
  await page.getByRole('button', { name: 'Crear mi gimnasio' }).click();

  await expect(
    page.getByRole('heading', { name: t('admin.home.greeting', { name: 'Hugo' }) }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: t('admin.nav.classes') }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: t('admin.nav.wod') })).toHaveCount(0);
});
