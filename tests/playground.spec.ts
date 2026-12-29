import { test, expect } from './fixtures';

test.describe('playground', () => {
  test('every preset runs and produces output', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/#/playground');
    const select = page.locator('.pg-toolbar select').first();
    const ids = await select
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value).filter((value) => value !== 'custom'));
    expect(ids).toHaveLength(10);

    for (const id of ids) {
      await select.selectOption(id);
      await page.getByRole('button', { name: 'Run', exact: true }).click();
      await page.waitForFunction(
        () => {
          const output = document.querySelector('.pg-output');
          return Boolean(output?.querySelector('.run-output')) && !output?.textContent?.includes('Running');
        },
        null,
        { timeout: 8000 },
      );
      const text = await page.locator('.pg-output').innerText();
      expect(text, `preset ${id}`).not.toMatch(/Failed|error|Run the code/i);
      expect(text.trim().length, `preset ${id}`).toBeGreaterThan(0);
    }
  });

  test('errors, reset preset and custom snippets work', async ({ page }) => {
    await page.goto('/#/playground');
    await page.locator('.pg-editor').fill('namespace broken\n\npub fn main() {\n    println(unknown_name)\n}');
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect(page.locator('.pg-output .run-output')).toContainText('unknown_name');
    await expect(page.locator('.pg-toolbar select').first()).toHaveValue('custom');

    await page.getByRole('button', { name: 'Reset preset', exact: true }).click();
    await expect(page.locator('.pg-toolbar select').first()).toHaveValue('hello');
    await expect(page.locator('.pg-editor')).toHaveValue(/^namespace hello/);
    await expect(page.locator('.pg-output .run-output')).toHaveCount(0);
  });

  test('editor overlay highlights, syncs scroll and runs with Ctrl+Enter', async ({ page }) => {
    await page.goto('/#/playground');
    await expect(page.locator('.pg-highlight .tk-k').first()).toBeVisible();
    expect(await page.locator('.pg-editor').evaluate((el) => getComputedStyle(el).fontSize)).toBe('14.5px');

    const code =
      Array.from({ length: 70 }, (_, index) => `let value_${index}: u64 = ${index} // comment ${index}`).join('\n') +
      '\nlet long_line = "this is a long string used to force horizontal scrolling in the editor"';
    await page.locator('.pg-editor').fill(code);
    await expect(page.locator('.pg-highlight .tk-c').first()).toBeVisible();
    await page.locator('.pg-editor').evaluate((el) => {
      el.scrollTop = 400;
      el.scrollLeft = 120;
      el.dispatchEvent(new Event('scroll'));
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = document.querySelector<HTMLTextAreaElement>('.pg-editor');
          const highlight = document.querySelector<HTMLPreElement>('.pg-highlight');
          return {
            editorTop: editor?.scrollTop ?? -1,
            editorLeft: editor?.scrollLeft ?? -1,
            highlightTop: highlight?.scrollTop ?? -2,
            highlightLeft: highlight?.scrollLeft ?? -2,
          };
        }),
      )
      .toMatchObject({ editorTop: 400, highlightTop: 400 });
    const sync = await page.evaluate(() => {
      const editor = document.querySelector<HTMLTextAreaElement>('.pg-editor');
      const highlight = document.querySelector<HTMLPreElement>('.pg-highlight');
      return {
        editorLeft: editor?.scrollLeft ?? -1,
        highlightLeft: highlight?.scrollLeft ?? -2,
      };
    });
    expect(sync.editorLeft).toBeGreaterThan(0);
    expect(sync.highlightLeft).toBe(sync.editorLeft);

    await page.getByRole('button', { name: 'Reset preset', exact: true }).click();
    await page.locator('.pg-editor').focus();
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('.pg-output .run-output')).toContainText('Hello from Go, Blood!');
  });
});
