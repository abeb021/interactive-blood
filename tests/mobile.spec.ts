import { test, expect } from './fixtures';

test.describe('mobile layout', () => {
  test('key pages do not overflow horizontally', async ({ page }) => {
    const pages = [
      '/',
      '/#/lesson/bridge',
      '/#/lesson/ownership',
      '/#/lesson/bridge?section=lab-translator',
      '/#/lesson/prove?section=lab-model',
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

  test('cover is a narrow column with dot grid, badge and 16 chapters', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas.dot-grid')).toBeVisible();
    await expect(page.locator('.hero-badge')).toBeVisible();
    await expect(page.locator('.lesson-row')).toHaveCount(16);
    await expect(page.locator('.site-nav-links')).toContainText('Playground');
    await page.locator('.site-nav-links').getByRole('link', { name: 'Labs', exact: true }).click();
    await expect(page).toHaveURL(/#\/labs$/);
  });

  test('chapter keeps prose and code readable, runs examples and navigates blocks', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await expect(page.locator('.chapter-pane-left')).toBeVisible();
    await expect(page.locator('.chapter-pane-right')).toBeVisible();
    await expect(page.locator('.transcript-section.is-active')).toHaveCount(1);

    const pre = page.locator('.animated-code-pre');
    expect(await pre.evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    await expect(page.locator('.animated-code-line.is-visible').first()).toContainText('namespace hello');

    await page.getByRole('button', { name: 'Next animation step', exact: true }).click();
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '1');

    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await expect(page.locator('.compare-code')).toBeVisible();
    await expect(page.locator('.compare-code .tk-k').first()).toBeVisible();
    await page.getByRole('button', { name: 'Blood', exact: true }).click();

    await page.locator('.bar-action.is-run').click();
    await expect(page.locator('.code-output .run-output')).toContainText('Hello from Go, Blood!');

    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.transcript-section.is-active .transcript-title')).toHaveText('The runtime model changed');
  });

  test('embedded lab and playground work on a phone viewport', async ({ page }) => {
    await page.goto('/#/lesson/bridge?section=lab-translator');
    await page.waitForSelector('.embedded-lab .translator');
    await page.locator('.embedded-lab .lab-bar select').selectOption('errors');
    await expect(page.locator('.embedded-lab .tl-pane')).toHaveCount(2);
    await expect(page.locator('.embedded-lab .tl-code .tk-k').first()).toBeVisible();

    await page.goto('/#/playground');
    await expect(page.locator('.pg-highlight .tk-k').first()).toBeVisible();
    expect(await page.locator('.pg-editor').evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.pg-output .run-output')).toContainText('Hello from Go, Blood!');
  });
});
