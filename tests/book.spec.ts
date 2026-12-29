import { test, expect } from './fixtures';

const hashOf = (page: import('@playwright/test').Page) => new URL(page.url()).hash;

test.describe('cover', () => {
  test('renders the minimal Blood cover with all 16 chapters', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.site-brand')).toHaveText('Blood');
    await expect(page.locator('canvas.dot-grid')).toBeVisible();
    await expect(page.locator('.hero-badge')).toBeVisible();
    await expect(page.locator('.lesson-row')).toHaveCount(16);
    await expect(page.locator('.level-heading')).toHaveCount(3);
    await expect(page.locator('.level-heading').first()).toHaveText('From Go to Blood');
    await expect(page.locator('.chapter-progress-ring')).toHaveCount(16);
    await expect(page.locator('.welcome-banner')).toContainText('Learn Blood by reading a little');

    // The old inherited chrome is gone.
    await expect(page.locator('canvas.wave-field')).toHaveCount(0);
    await expect(page.locator('.hero-title')).toHaveCount(0);
    await expect(page.locator('.contents-trigger')).toHaveCount(0);

    const style = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      return {
        background: body.backgroundColor,
        color: body.color,
        font: body.fontFamily,
        ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
        accent: getComputedStyle(document.documentElement).getPropertyValue('--link').trim(),
      };
    });
    expect(style.background).toBe('rgb(0, 0, 0)');
    expect(style.color).toBe('rgb(241, 239, 232)');
    expect(style.ink).toBe('#f1efe8');
    expect(style.accent).toBe('#dc1f3a');
    expect(style.font).toContain('Commit Mono');
  });

  test('chapter list navigation, progress, Continue and reset work', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.continue-link')).toContainText(/Get started|All caught up/);
    await expect(page.locator('.site-nav-links')).toContainText('Labs');
    await expect(page.locator('.site-nav-links')).toContainText('Playground');
    await expect(page.locator('.site-nav-links')).toContainText('GitHub');
    await expect(page.locator('.site-footer')).toContainText('Blood Book');

    await page.goto('/#/lesson/bridge?section=checkpoint');
    await page.waitForSelector('.checkpoint');
    await page.locator('.quiz-option').nth(2).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Correct. Lesson complete.');

    await page.getByRole('link', { name: 'Go home', exact: true }).click();
    await expect(page).toHaveURL(/#\/$/);
    const continueLink = page.getByRole('link', { name: /Continue/ });
    await expect(continueLink).toBeVisible();
    await expect(continueLink).toHaveAttribute('href', /#\/lesson\/bridge\?section=checkpoint/);
    const firstRow = page.locator('.lesson-row').first();
    await expect(firstRow.locator('.chapter-row-count')).toHaveText('Done');
    await expect(page.locator('.home-reset')).toBeVisible();

    await continueLink.click();
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-section-kind', 'checkpoint');
    await expect(page.locator('.explanation')).toBeVisible();

    await page.goto('/');
    await page.getByRole('button', { name: 'Reset progress', exact: true }).click();
    await expect(page.locator('.continue-link')).toContainText('Get started');
    await expect(page.locator('.lesson-row').first().locator('.chapter-row-count')).toHaveText('0/6');
    await expect(page.locator('.home-reset')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('study-progress-blood'))).not.toContain('"bridge":true');
  });

  test('site links navigate to labs and playground', async ({ page }) => {
    await page.goto('/');
    await page.locator('.site-nav-links').getByRole('link', { name: 'Labs', exact: true }).click();
    await expect(page).toHaveURL(/#\/labs$/);
    await expect(page.locator('.page-head h1')).toHaveText('Labs');
    await page.locator('.site-nav-links').getByRole('link', { name: 'Playground', exact: true }).click();
    await expect(page).toHaveURL(/#\/playground$/);
    await expect(page.locator('.page-head h1')).toHaveText('Playground');
    expect(hashOf(page)).toBe('#/playground');
  });

  test('desktop pages do not overflow horizontally', async ({ page }) => {
    const pages = [
      '/',
      '/#/lesson/bridge',
      '/#/lesson/ownership',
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
      await page.waitForTimeout(120);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(metrics.scrollWidth, path).toBeLessThanOrEqual(metrics.innerWidth + 1);
    }
  });
});
