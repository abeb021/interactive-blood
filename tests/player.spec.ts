import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

async function blurActive(page: Page) {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  });
}

async function seekRange(page: Page, ratio: number) {
  await page.locator('input[aria-label="Scrub section"]').evaluate((element, value) => {
    const input = element as HTMLInputElement;
    const max = Number(input.max);
    const next = String(max * value);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, ratio);
}

test.describe('guided player', () => {
  test('play, pause, word click, scrub, step and outline controls work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await expect(page.locator('.transport-time')).toContainText('0:00 /');

    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await page.waitForTimeout(900);
    await expect(page.locator('.transport-time')).not.toContainText('0:00 /');
    await expect(page.locator('.transcript-section.is-active .word.is-active')).toHaveCount(1);

    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    const pausedTime = await page.locator('.transport-time').innerText();
    await page.waitForTimeout(500);
    await expect(page.locator('.transport-time')).toHaveText(pausedTime);
    expect(await page.evaluate(() => localStorage.getItem('study-progress-blood'))).toContain('"time":');

    // Clicking a transcript word seeks to that reading position.
    const word = page.locator('.transcript-section.is-active .word').nth(14);
    const wordText = await word.innerText();
    await word.click();
    await expect(page.locator('.transcript-section.is-active .word.is-active')).toHaveText(wordText);

    // Scrubber seeks the section.
    await seekRange(page, 0.6);
    const scrubbed = await page.locator('.transport-time').innerText();
    expect(scrubbed).not.toBe(pausedTime);
    await expect(page.locator('.animated-code-line').first()).toBeVisible();

    // Animation step forward and back.
    await blurActive(page);
    await page.keyboard.press('r');
    await expect(page.locator('.transport-time')).toContainText('0:00 /');
    const stepBefore = await page.locator('.stage-meta').innerText();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.stage-meta')).not.toHaveText(stepBefore);
    const stepAfter = await page.locator('.stage-meta').innerText();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.stage-meta')).toHaveText(stepBefore);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.stage-meta')).toHaveText(stepAfter);

    // Up/down move between blocks (sections); left/right stay inside the block.
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.stage-head h2')).toHaveText('The runtime model changed');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.stage-head h2')).toHaveText('One program, two languages');

    // Section navigation and outline.
    await page.keyboard.press('j');
    await expect(page.locator('.stage-head h2')).toHaveText('The runtime model changed');
    await page.keyboard.press('k');
    await expect(page.locator('.stage-head h2')).toHaveText('One program, two languages');
    await page.getByRole('button', { name: 'Outline', exact: true }).click();
    await expect(page.locator('.chapter-outline')).toBeVisible();
    await page.locator('.outline-row').nth(2).click();
    await expect(page.locator('.stage-head h2')).toHaveText('The error and interface replacements');
    await expect(page.locator('.chapter-outline')).toHaveCount(0);
    await expect(page.locator('.lesson-nav-next')).toBeVisible();
  });

  test('keyboard shortcuts cover sections, first, last, restart and home', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await blurActive(page);

    await page.keyboard.press('Shift+G');
    await expect(page.locator('.stage-head h2')).toHaveText('Checkpoint');
    await expect(page.getByRole('button', { name: 'Last section', exact: true })).toBeDisabled();

    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await expect(page.locator('.stage-head h2')).toHaveText('One program, two languages');
    await expect(page.getByRole('button', { name: 'First section', exact: true })).toBeDisabled();

    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    await page.keyboard.press('Space');
    await page.keyboard.press('r');
    await expect(page.locator('.transport-time')).toContainText('0:00 /');

    await blurActive(page);
    await page.keyboard.press('g');
    await page.keyboard.press('h');
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('.hero-title')).toHaveText('Blood');
  });

  test('autoplay advances across sections and the cover resumes with Continue', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await seekRange(page, 0.98);
    await blurActive(page);
    await page.keyboard.press('Space');
    await expect(page.locator('.stage-head h2')).toHaveText('The runtime model changed', { timeout: 6000 });
    await page.keyboard.press('Space');

    await page.locator('.chapter-back').click();
    await expect(page).toHaveURL(/#\/$/);
    const row = page.locator('.lesson-row').first();
    await expect(row.locator('.chapter-progress-track')).not.toHaveAttribute('aria-valuenow', '0');
    const continueLink = page.getByRole('link', { name: 'Continue', exact: true });
    await expect(continueLink).toHaveAttribute('href', /#\/lesson\/bridge\?section=the-runtime-model-changed/);
    await continueLink.click();
    await expect(page.locator('.stage-head h2')).toHaveText('The runtime model changed');

    await page.goto('/');
    await page.getByRole('button', { name: 'Reset progress', exact: true }).click();
    await expect(page.locator('.lesson-row-meta').first()).toHaveText('0%');
    await expect(page.getByRole('link', { name: 'Start chapter 1', exact: true })).toBeVisible();
  });

  test('reduced motion disables autoplay and instant stepping remains available', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
    await expect(page.locator('.transport-note')).toContainText('Reduced motion');

    await blurActive(page);
    await page.keyboard.press('Space');
    await page.waitForTimeout(600);
    await expect(page.locator('.transport-time')).toContainText('0:00 /');

    const stepBefore = await page.locator('.stage-meta').innerText();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.stage-meta')).not.toHaveText(stepBefore);
    const transition = await page
      .locator('.transcript-section.is-active .word')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');
  });
});
