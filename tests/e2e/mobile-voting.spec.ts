import { expect, test } from '@playwright/test';
import { injectMockApi } from './helpers';
test.use({ viewport: { width: 375, height: 800 } });
test('a voter selects a feature and submits', async ({ page }) => {
  await injectMockApi(page);
  await page.goto('/vote?session=demo-001');
  const submit = page.getByRole('button', { name: /submit vote/i });
  await expect(submit).toBeDisabled();
  await page.getByRole('radio').first().click();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole('heading', { name: /thank you for voting/i })).toBeVisible();
});
test('a closed session cannot be voted on', async ({ page }) => {
  await injectMockApi(page, { sessionClosed: true });
  await page.goto('/vote?session=demo-001');
  await expect(page.getByRole('button', { name: /submit vote/i })).toHaveCount(0);
});
