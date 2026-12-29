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

  test('home shows waves, chapter progress and the contents sheet closes with Escape', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('canvas.wave-field')).toHaveCount(1);
    await expect(page.locator('.lesson-row')).toHaveCount(16);

    await page.getByRole('button', { name: 'Contents', exact: true }).click();
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.contents-sheet.is-open')).toHaveCount(0);
  });

  test('chapter keeps prose and code readable, runs examples and opens the concept map', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await expect(page.locator('.chapter-prose')).toBeVisible();
    await expect(page.locator('.chapter-stage')).toBeVisible();
    await expect(page.locator('.transcript-section.is-active')).toHaveCount(1);

    const pre = page.locator('.animated-code-pre');
    expect(await pre.evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    await expect(page.locator('.animated-code-line').first()).toContainText('namespace hello');

    await page.locator('.go-compare summary').click();
    const goPre = page.locator('.go-compare .codeblock pre');
    expect(await goPre.evaluate((el) => getComputedStyle(el).fontSize)).toBe('13.5px');
    await expect(page.locator('.go-compare .codeblock .tk-k').first()).toBeVisible();

    await page.locator('.concept-map summary').click();
    await expect(page.locator('.concept-map .diagram-mobile')).toBeVisible();
    await expect(page.locator('.concept-map .diagram-svg')).toBeHidden();
    const cards = page.locator('.concept-map .dg-flow-node');
    expect(await cards.count()).toBeGreaterThan(0);
    const label = await cards.first().locator('.dg-flow-label').innerText();
    await cards.first().click();
    await expect(page.locator('.concept-map .diagram-detail')).toContainText(label);

    await page.locator('.animated-code .code-action.is-run').click();
    await expect(page.locator('.animated-code .run-output')).toContainText('Hello from Go, Blood!');

    await page.keyboard.press('j');
    await expect(page.locator('.stage-head h2')).toHaveText('The runtime model changed');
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
