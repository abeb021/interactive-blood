import { test, expect } from './fixtures';

test.describe('mobile layout', () => {
  test('key pages do not overflow horizontally', async ({ page }) => {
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

  test('home shows waves and the contents sheet closes with Escape', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas.wave-field')).toHaveCount(1);
    await expect(page.locator('.lesson-row')).toHaveCount(16);

    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(0);
  });

  test('lesson diagram becomes tappable cards and code stays readable', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await expect(page.locator('.diagram-mobile')).toBeVisible();
    await expect(page.locator('.diagram-svg')).toBeHidden();

    const cards = page.locator('.dg-flow-node');
    expect(await cards.count()).toBeGreaterThan(0);
    const label = await cards.first().locator('.dg-flow-label').innerText();
    await cards.first().click();
    await expect(page.locator('.diagram-detail')).toContainText(label);

    const pre = page.locator('.codeblock pre').first();
    expect(await pre.evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    const columns = await page
      .locator('.compare-grid')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
    expect(columns).toBe(1);

    await page.locator('.codeblock .code-action.is-run').first().click();
    await expect(page.locator('.codeblock .run-output').first()).toContainText('Hello from Go, Blood!');
  });

  test('playground highlights code and runs', async ({ page }) => {
    await page.goto('/#/playground');
    await expect(page.locator('.pg-highlight .tk-k').first()).toBeVisible();
    expect(await page.locator('.pg-editor').evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.pg-output .run-output')).toContainText('Hello from Go, Blood!');
  });
});
