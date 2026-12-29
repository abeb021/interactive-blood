import { test, expect } from './fixtures';

const hashOf = (page: import('@playwright/test').Page) => new URL(page.url()).hash;

test.describe('cover', () => {
  test('renders the wave field, Blood accent and all lessons', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero-title')).toHaveText('Blood');
    await expect(page.locator('canvas.wave-field')).toHaveCount(1);
    await expect(page.locator('.lesson-row')).toHaveCount(16);

    const state = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.wave-field');
      const rect = canvas?.getBoundingClientRect();
      return {
        accent: getComputedStyle(document.documentElement).getPropertyValue('--link').trim(),
        canvasWidth: canvas?.width ?? 0,
        canvasHeight: canvas?.height ?? 0,
        cssWidth: rect?.width ?? 0,
      };
    });
    expect(state.accent).toBe('#dc1f3a');
    expect(state.canvasWidth).toBeGreaterThan(0);
    expect(state.canvasHeight).toBeGreaterThan(0);
    expect(state.cssWidth).toBeGreaterThan(0);
  });

  test('level and topic filters live in the URL and survive reload', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Level 2', exact: true }).click();
    await expect(page.locator('.lesson-row')).toHaveCount(6);
    expect(hashOf(page)).toContain('level=ownership');

    await page.locator('.curriculum-controls select').selectOption({ label: 'Failures' });
    await expect(page.locator('.lesson-row')).toHaveCount(1);
    await expect(page.locator('.lesson-row-title')).toHaveText('Failures without nil');
    expect(hashOf(page)).toContain('topic=Failures');

    await page.reload();
    await expect(page.locator('.lesson-row')).toHaveCount(1);
    await expect(page.locator('.curriculum-controls select')).toHaveValue('Failures');

    await page.getByRole('button', { name: 'All levels', exact: true }).click();
    await page.locator('.curriculum-controls select').selectOption('all');
    await expect(page.locator('.lesson-row')).toHaveCount(16);
    await expect.poll(() => hashOf(page)).toBe('#/');
  });

  test('contents sheet handles accent persistence and closes', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(1);
    expect(await page.locator('.contents-list li a').count()).toBeGreaterThanOrEqual(16);

    await page.getByRole('button', { name: 'Green', exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--link').trim()))
      .toBe('#58D68D');

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--link').trim()))
      .toBe('#58D68D');

    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await page.getByRole('button', { name: 'Blood red', exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--link').trim()))
      .toBe('#dc1f3a');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(0);

    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(0);

    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await page.locator('.contents-sheet').getByRole('link', { name: /Playground/ }).click();
    await expect(page).toHaveURL(/#\/playground$/);
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(0);
  });
});

test.describe('desktop layout', () => {
  const pages = [
    '/',
    '/#/lesson/bridge',
    '/#/playground',
    '/#/labs',
    '/#/labs/translator',
    '/#/labs/overflow',
    '/#/labs/ownership',
    '/#/labs/failures',
    '/#/labs/services',
    '/#/labs/model',
  ];

  test('no page overflows horizontally', async ({ page }) => {
    for (const path of pages) {
      await page.goto(path);
      await page.waitForTimeout(150);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(metrics.scrollWidth, path).toBeLessThanOrEqual(metrics.innerWidth + 1);
    }
  });
});
