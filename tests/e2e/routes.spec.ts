import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { injectMockApi } from './helpers';
const ROUTES: Array<{ path: string; heading: RegExp }> = [
  { path: '/', heading: /./ },
  { path: '/voting', heading: /What should we build next/i },
  { path: '/vote?session=demo-001', heading: /./ },
  { path: '/admin', heading: /./ },
  { path: '/booking/does-not-exist', heading: /./ },
  { path: '/no-such-page', heading: /Page not found/i },
];
const WIDTHS = [375, 768, 1366, 1920];
test.beforeEach(async ({ page }) => injectMockApi(page));
for (const { path, heading } of ROUTES) {
  test(`route ${path} resolves on direct load and on refresh`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('#root')).not.toBeEmpty();
    await expect(page.locator('main')).toContainText(/\S/);
    if (heading.source !== '.') await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
    await page.reload();
    await expect(page.locator('#root')).not.toBeEmpty();
    await expect(page.locator('main')).toContainText(/\S/);
  });
  test(`route ${path} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main')).toContainText(/\S/);
    // Let the page-transition fade finish so axe does not sample half-transparent text.
    await page.waitForTimeout(600);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}
for (const width of WIDTHS) {
  test(`layout has no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/voting', '/vote?session=demo-001']) {
      await page.goto(path);
      await expect(page.locator('main')).toContainText(/\S/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} at ${width}`).toBeLessThanOrEqual(1);
    }
  });
}
