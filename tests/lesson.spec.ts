import { test, expect } from './fixtures';

test.describe('lessons', () => {
  test('diagram steps, compare layout, syntax palette and inline run work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await expect(page.locator('.lesson-title')).toHaveText('The Go → Blood map');
    await expect(page.locator('.diagram-svg')).toBeVisible();
    expect(await page.locator('.diagram-svg .dg-node').count()).toBeGreaterThan(0);

    await page.locator('.stage-tab').nth(1).click();
    await expect(page.locator('.stage-tab').nth(1)).toHaveAttribute('aria-selected', 'true');
    const firstNode = page.locator('.diagram-svg .dg-node').first();
    await firstNode.click();
    await expect(page.locator('.diagram-detail')).not.toContainText('Select a block');
    await expect(page.locator('.diagram-detail strong')).not.toBeEmpty();

    await page.locator('.stage-tab').nth(0).click();
    const compare = page.locator('.compare-grid');
    await expect(compare.locator('.compare-pane')).toHaveCount(2);
    const columns = await compare.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(columns).toBe(1);

    const codeMetrics = await page.locator('.codeblock pre').first().evaluate((el) => {
      const style = getComputedStyle(el);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight };
    });
    expect(codeMetrics.fontSize).toBe('14.5px');

    const palette = await page.evaluate(() => {
      const color = (cls: string) => {
        const el = document.querySelector(`.codeblock .${cls}`);
        return el ? getComputedStyle(el).color : null;
      };
      return {
        keyword: color('tk-k'),
        type: color('tk-t'),
        string: color('tk-s'),
        punctuation: color('tk-p'),
        fn: color('tk-f'),
      };
    });
    expect(palette).toEqual({
      keyword: 'rgb(220, 31, 58)',
      type: 'rgb(168, 161, 149)',
      string: 'rgb(209, 188, 140)',
      punctuation: 'rgb(104, 104, 104)',
      fn: 'rgb(255, 255, 255)',
    });

    await page.locator('.codeblock .code-action.is-run').first().click();
    const output = page.locator('.codeblock .run-output').first();
    await expect(output).toContainText('Hello from Go, Blood!');
    await expect(output).toContainText('Test passed.');

    await page
      .locator('.codeblock')
      .filter({ has: page.locator('.code-action.is-run') })
      .first()
      .getByRole('button', { name: 'Edit', exact: true })
      .click();
    await expect(page).toHaveURL(/#\/playground$/);
    await expect(page.locator('.pg-toolbar select').first()).toHaveValue('custom');
    await expect(page.locator('.pg-editor')).toHaveValue(/namespace hello/);
  });

  test('checkpoint, progress persistence and next lesson work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    const options = page.locator('.quiz-option');
    await options.nth(0).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Not quite');

    await options.nth(2).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Correct. Lesson complete.');
    expect(await page.evaluate(() => localStorage.getItem('study-progress-blood'))).toContain('"bridge":true');

    await page.reload();
    await expect(page.locator('.lesson-meta')).toContainText('Completed');
    expect(await page.locator('.quiz-option.is-correct').count()).toBeGreaterThan(0);

    await page.locator('.lesson-nav-next').click();
    await expect(page.locator('.lesson-title')).not.toHaveText('The Go → Blood map');
  });

  test('every runnable lesson example runs in the browser', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/');
    const ids = await page.locator('.lesson-row').evaluateAll((rows) =>
      rows.map((row) => (row.getAttribute('href') ?? '').replace('#/lesson/', '')),
    );
    expect(ids).toHaveLength(16);

    let runs = 0;
    for (const id of ids) {
      await page.goto(`/#/lesson/${id}`);
      await page.waitForSelector('.lesson-stage');
      const tabCount = await page.locator('.stage-tab').count();
      for (let step = 0; step < tabCount; step += 1) {
        await page.locator('.stage-tab').nth(step).click();
        await page.waitForTimeout(80);
        const blocks = page.locator('.codeblock').filter({ has: page.locator('.code-action.is-run') });
        const count = await blocks.count();
        for (let index = 0; index < count; index += 1) {
          const block = blocks.nth(index);
          await block.locator('.code-action.is-run').click();
          const output = block.locator('.run-output');
          await output.waitFor({ timeout: 8000 });
          const text = await output.innerText();
          expect(text, `${id} step ${step + 1} block ${index + 1}`).not.toMatch(
            /Failed|error|undefined variable/i,
          );
          expect(text.trim().length, `${id} step ${step + 1} block ${index + 1}`).toBeGreaterThan(0);
          runs += 1;
        }
      }
    }
    expect(runs).toBe(22);
  });
});
