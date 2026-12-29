import { test, expect } from './fixtures';

test.describe('guided chapters', () => {
  test('split reader, synchronized code steps, compare, palette and inline run work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await expect(page.locator('.chapter-head h1')).toHaveText('The Go → Blood map');
    await expect(page.locator('.chapter-prose')).toBeVisible();
    await expect(page.locator('.chapter-stage')).toBeVisible();
    await expect(page.locator('.transcript-section').first()).toHaveClass(/is-active/);
    await expect(page.locator('.transcript-section')).toHaveCount(6);

    const code = page.locator('.animated-code');
    await expect(code.locator('.animated-code-line').first()).toContainText('namespace hello');
    await expect(page.locator('.stage-meta')).toContainText('Step 1 of');

    const metaBefore = await page.locator('.stage-meta').innerText();
    await page.getByRole('button', { name: 'Next animation step', exact: true }).click();
    await expect(page.locator('.stage-meta')).not.toHaveText(metaBefore);
    await expect(code.locator('.animated-code-line')).not.toHaveCount(1);
    await page.getByRole('button', { name: 'Previous animation step', exact: true }).click();
    await expect(page.locator('.stage-meta')).toHaveText(metaBefore);

    const codeMetrics = await code.locator('.animated-code-pre').evaluate((el) => {
      const style = getComputedStyle(el);
      return { fontSize: style.fontSize, lineHeight: style.lineHeight };
    });
    expect(codeMetrics.fontSize).toBe('14.5px');

    // Go comparison lives in a collapsible reference under the animated Blood code.
    await page.locator('.go-compare summary').click();
    const goBlock = page.locator('.go-compare .codeblock');
    await expect(goBlock.locator('.tk-k').first()).toBeVisible();
    const palette = await page.evaluate(() => {
      const color = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? getComputedStyle(el).color : null;
      };
      return {
        keyword: color('.go-compare .codeblock .tk-k'),
        type: color('.go-compare .codeblock .tk-t'),
        string: color('.go-compare .codeblock .tk-s'),
        punctuation: color('.go-compare .codeblock .tk-p'),
        fn: color('.go-compare .codeblock .tk-f'),
        bloodKeyword: color('.animated-code .tk-k'),
      };
    });
    expect(palette).toEqual({
      keyword: 'rgb(220, 31, 58)',
      type: 'rgb(168, 161, 149)',
      string: 'rgb(209, 188, 140)',
      punctuation: 'rgb(104, 104, 104)',
      fn: 'rgb(255, 255, 255)',
      bloodKeyword: 'rgb(220, 31, 58)',
    });

    await code.locator('.code-action.is-run').click();
    const output = code.locator('.run-output');
    await expect(output).toContainText('Hello from Go, Blood!');
    await expect(output).toContainText('Test passed.');

    await code.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page).toHaveURL(/#\/playground$/);
    await expect(page.locator('.pg-toolbar select').first()).toHaveValue('custom');
    await expect(page.locator('.pg-editor')).toHaveValue(/namespace hello/);
  });

  test('Blood animated code steps reveal all syntax palette tokens', async ({ page }) => {
    await page.goto('/#/lesson/bridge?section=read-a-blood-file-end-to-end');
    await expect(page.locator('.stage-head h2')).toHaveText('Read a Blood file end to end');
    for (let i = 0; i < 4; i += 1) {
      await page.getByRole('button', { name: 'Next animation step', exact: true }).click();
    }
    const classes = ['tk-k', 'tk-t', 'tk-s', 'tk-p', 'tk-f'];
    for (const cls of classes) {
      await expect(page.locator(`.animated-code .${cls}`).first()).toBeVisible();
    }
    const color = await page.locator('.animated-code .tk-s').first().evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe('rgb(209, 188, 140)');
    await expect(page.locator('.animated-code')).toContainText('test "a slug has no spaces"');
  });

  test('embedded labs render inside chapter flow for every lab', async ({ page }) => {
    const pairs = [
      ['bridge', 'translator'],
      ['values', 'overflow'],
      ['ownership', 'ownership'],
      ['linear', 'ownership'],
      ['failures', 'failures'],
      ['services', 'services'],
      ['prove', 'model'],
    ];
    for (const [chapter, lab] of pairs) {
      await page.goto(`/#/lesson/${chapter}?section=lab-${lab}`);
      await page.waitForSelector('.embedded-lab .lab');
      await expect(page.locator('.embedded-lab .lab')).toBeVisible();
      await expect(page.locator('.embedded-lab-head a')).toHaveAttribute('href', `#/labs/${lab}`);
    }

    await page.goto('/#/lesson/bridge?section=lab-translator');
    await page.locator('.embedded-lab .lab-bar select').selectOption('errors');
    await page.locator('.embedded-lab').getByRole('tab', { name: /handles it/ }).click();
    await expect(page.locator('.embedded-lab .tl-step-body h3')).toContainText(/handles/i);
    await expect(page.locator('.embedded-lab .tl-line.is-active')).toHaveCount(2);

    await page.goto('/#/lesson/prove?section=lab-model');
    await expect(page.locator('.embedded-lab .mdl-verdict h3')).toHaveText('Proved');
    await page.locator('.embedded-lab').getByRole('switch').click();
    await expect(page.locator('.embedded-lab .mdl-verdict h3')).toHaveText('Violated');
  });

  test('checkpoint, progress persistence, Continue and next chapter work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.getByRole('button', { name: 'Outline', exact: true }).click();
    await expect(page.locator('.outline-row')).toHaveCount(6);
    await page.locator('.outline-row').last().click();
    await expect(page.locator('.stage-head h2')).toHaveText('Checkpoint');
    await expect(page.locator('.command-section')).toContainText('blood check');

    const options = page.locator('.quiz-option');
    await options.nth(0).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Not quite');

    await options.nth(2).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Correct. Lesson complete.');
    await expect(page.locator('.explanation')).toContainText('fails');
    expect(await page.evaluate(() => localStorage.getItem('study-progress-blood'))).toContain('"bridge":true');

    await page.reload();
    await expect(page.locator('.chapter-meta')).toContainText('Completed');
    await expect(page.locator('.stage-head h2')).toHaveText('Checkpoint');
    expect(await page.locator('.quiz-option.is-correct').count()).toBeGreaterThan(0);
    await expect(page.locator('.explanation')).toBeVisible();

    await page.goto('/');
    const continueLink = page.getByRole('link', { name: 'Continue', exact: true });
    await expect(continueLink).toBeVisible();
    await expect(continueLink).toHaveAttribute('href', /#\/lesson\/bridge\?section=checkpoint/);
    const row = page.locator('.lesson-row').first();
    await expect(row.locator('.lesson-row-meta')).toHaveText('Completed');
    await expect(row.locator('.chapter-progress-track')).toHaveAttribute('aria-valuenow', '100');
    await continueLink.click();
    await expect(page.locator('.chapter-head h1')).toHaveText('The Go → Blood map');
    await expect(page.locator('.explanation')).toBeVisible();

    await page.locator('.lesson-nav-next').click();
    await expect(page.locator('.chapter-head h1')).toHaveText('Projects, namespaces & packages');
  });

  test('every runnable chapter example runs in the browser', async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto('/');
    const ids = await page.locator('.lesson-row').evaluateAll((rows) =>
      rows.map((row) => (row.getAttribute('href') ?? '').replace('#/lesson/', '')),
    );
    expect(ids).toHaveLength(16);

    let runs = 0;
    for (const id of ids) {
      await page.goto(`/#/lesson/${id}`);
      await page.waitForSelector('.chapter-page');
      for (let section = 0; section < 8; section += 1) {
        const runButton = page.locator('.animated-code .code-action.is-run');
        if ((await runButton.count()) > 0) {
          await runButton.first().click();
          const output = page.locator('.animated-code .run-output').first();
          await output.waitFor({ timeout: 8000 });
          const text = await output.innerText();
          expect(text, `${id} section ${section + 1}`).not.toMatch(/Failed|error|undefined variable/i);
          expect(text.trim().length, `${id} section ${section + 1}`).toBeGreaterThan(0);
          runs += 1;
        }
        const next = page.getByRole('button', { name: 'Next section', exact: true });
        if (await next.isDisabled()) break;
        await next.click();
        await page.waitForTimeout(30);
      }
    }
    expect(runs).toBe(22);
  });
});
