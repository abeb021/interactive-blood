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

const activeTitle = (page: Page) => page.locator('.transcript-section.is-active .transcript-title');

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
    await expect(page.locator('.animated-code-line.is-visible').first()).toBeVisible();

    // Animation step forward and back with Left/Right.
    await blurActive(page);
    await page.keyboard.press('r');
    await expect(page.locator('.transport-time')).toContainText('0:00 /');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '0');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '1');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '0');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '1');

    // Up/down move between blocks (sections); left/right stay inside the block.
    await page.keyboard.press('ArrowDown');
    await expect(activeTitle(page)).toHaveText('The runtime model changed');
    await page.keyboard.press('ArrowUp');
    await expect(activeTitle(page)).toHaveText('One program, two languages');

    await page.keyboard.press('j');
    await expect(activeTitle(page)).toHaveText('The runtime model changed');
    await page.keyboard.press('k');
    await expect(activeTitle(page)).toHaveText('One program, two languages');

    await page.getByRole('button', { name: /Outline:/ }).click();
    await expect(page.locator('.chapter-outline')).toBeVisible();
    await expect(page.locator('.outline-row')).toHaveCount(6);
    await page.locator('.outline-row').nth(2).click();
    await expect(activeTitle(page)).toHaveText('The error and interface replacements');
    await expect(page.locator('.chapter-outline')).toHaveCount(0);

    await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
    await expect(page.locator('.keys-panel')).toContainText('Play or pause');
    await expect(page.locator('.keys-panel')).toContainText('Animation step');
    await page.keyboard.press('Escape');
    await expect(page.locator('.keys-panel')).toHaveCount(0);
  });

  test('keyboard shortcuts cover sections, first, last, restart and home', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await blurActive(page);

    await page.keyboard.press('Shift+G');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-section-kind', 'checkpoint');
    await expect(page.getByRole('button', { name: 'Next section', exact: true })).toBeDisabled();

    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await expect(activeTitle(page)).toHaveText('One program, two languages');
    await expect(page.getByRole('button', { name: 'Previous section', exact: true })).toBeDisabled();

    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    await page.keyboard.press('Space');
    await page.keyboard.press('r');
    await expect(page.locator('.transport-time')).toContainText('0:00 /');

    await blurActive(page);
    await page.keyboard.press('g');
    await page.keyboard.press('h');
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('canvas.wave-field')).toBeVisible();
  });

  test('autoplay advances across sections and the cover resumes with Continue', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await seekRange(page, 0.98);
    await blurActive(page);
    await page.keyboard.press('Space');
    await expect(activeTitle(page)).toHaveText('The runtime model changed', { timeout: 6000 });
    await page.keyboard.press('Space');

    await page.getByRole('link', { name: 'Go home', exact: true }).click();
    await expect(page).toHaveURL(/#\/$/);
    const row = page.locator('.lesson-row').first();
    await expect(row.locator('.chapter-row-count')).not.toHaveText('0/6');
    const continueLink = page.getByRole('link', { name: /Continue/ });
    await expect(continueLink).toHaveAttribute('href', /#\/lesson\/bridge\?section=the-runtime-model-changed/);
    await continueLink.click();
    await expect(activeTitle(page)).toHaveText('The runtime model changed');

    await page.goto('/');
    await page.getByRole('button', { name: 'Reset progress', exact: true }).click();
    await expect(page.locator('.lesson-row').first().locator('.chapter-row-count')).toHaveText('0/6');
    await expect(page.locator('.continue-link')).toContainText('Get started');
  });

  test('reduced motion disables autoplay and instant stepping remains available', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/lesson/bridge');
    await page.waitForSelector('.chapter-page');
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();

    await blurActive(page);
    await page.keyboard.press('Space');
    await page.waitForTimeout(600);
    await expect(page.locator('.transport-time')).toContainText('0:00 /');

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-step', '1');
    const transition = await page
      .locator('.transcript-section.is-active .word')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(transition).toBe('0s');

    await page.getByRole('button', { name: 'Keyboard shortcuts', exact: true }).click();
    await expect(page.locator('.keys-panel')).toContainText('reduced motion');
  });
});
