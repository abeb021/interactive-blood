import { test, expect } from './fixtures';

test.describe('guided chapters', () => {
  test('split reader, sync steps, Go comparison, palette and inline run work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await expect(page.locator('.bar-title')).toHaveText('The Go → Blood map');
    await expect(page.locator('.chapter-pane-left')).toBeVisible();
    await expect(page.locator('.chapter-pane-right')).toBeVisible();
    await expect(page.locator('.transcript-section')).toHaveCount(6);
    await expect(page.locator('.transcript-section.is-active')).toHaveCount(1);
    await expect(page.locator('.animated-code')).toHaveAttribute('data-step', '0');
    await expect(page.locator('.animated-code-line.is-visible').first()).toContainText('namespace hello');

    await page.getByRole('button', { name: 'Next animation step', exact: true }).click();
    await expect(page.locator('.animated-code')).toHaveAttribute('data-step', '1');
    const visibleAfter = await page.locator('.animated-code-line.is-visible').count();
    expect(visibleAfter).toBeGreaterThan(1);
    await expect(page.locator('.animated-code-line.is-dimmed').first()).toBeVisible();
    await page.getByRole('button', { name: 'Previous animation step', exact: true }).click();
    await expect(page.locator('.animated-code')).toHaveAttribute('data-step', '0');

    const metrics = await page.locator('.animated-code-pre').evaluate((el) => {
      const style = getComputedStyle(el);
      return { fontSize: style.fontSize, fontFamily: style.fontFamily };
    });
    expect(metrics.fontSize).toBe('15px');
    expect(metrics.fontFamily).toContain('Commit Mono');

    const bloodKeyword = await page
      .locator('.animated-code .tk-k')
      .first()
      .evaluate((el) => getComputedStyle(el).color);
    expect(bloodKeyword).toBe('rgb(220, 31, 58)');

    // Compact Go comparison toggle with the same palette.
    await page.getByRole('button', { name: 'Go', exact: true }).click();
    await expect(page.locator('.compare-code')).toBeVisible();
    const palette = await page.evaluate(() => {
      const color = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? getComputedStyle(el).color : null;
      };
      return {
        keyword: color('.compare-code .tk-k'),
        type: color('.compare-code .tk-t'),
        string: color('.compare-code .tk-s'),
        punctuation: color('.compare-code .tk-p'),
        fn: color('.compare-code .tk-f'),
      };
    });
    expect(palette.keyword).toBe('rgb(220, 31, 58)');
    expect(palette.type).toBe('rgb(168, 161, 149)');
    expect(palette.string).toBe('rgb(209, 188, 140)');
    expect(palette.punctuation).toBe('rgb(104, 104, 104)');
    expect(palette.fn).toBe('rgb(255, 255, 255)');
    await page.getByRole('button', { name: 'Blood', exact: true }).click();

    await page.locator('.bar-action.is-run').click();
    const output = page.locator('.code-output .run-output');
    await expect(output).toContainText('Hello from Go, Blood!');
    await expect(output).toContainText('Test passed.');

    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page).toHaveURL(/#\/playground$/);
    await expect(page.locator('.pg-toolbar select').first()).toHaveValue('custom');
    await expect(page.locator('.pg-editor')).toHaveValue(/namespace hello/);
  });

  test('animated code reveals all Blood syntax palette tokens', async ({ page }) => {
    await page.goto('/#/lesson/bridge?section=read-a-blood-file-end-to-end');
    await expect(page.locator('.bar-title')).toHaveText('The Go → Blood map');
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Next animation step', exact: true }).click();
    }
    for (const cls of ['tk-k', 'tk-t', 'tk-s', 'tk-p', 'tk-f']) {
      await expect(page.locator(`.animated-code .${cls}`).first()).toBeVisible();
    }
    const color = await page.locator('.animated-code .tk-s').first().evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe('rgb(209, 188, 140)');
    await expect(page.locator('.animated-code')).toContainText('test "a slug has no spaces"');
  });

  test('transcripts are micro-sections of at most ~70 words', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/');
    const ids = await page.locator('.lesson-row').evaluateAll((rows) =>
      rows.map((row) => (row.getAttribute('href') ?? '').replace('#/lesson/', '')),
    );
    let maxWords = 0;
    for (const id of ids) {
      await page.goto(`/#/lesson/${id}`);
      await page.waitForSelector('.transcript-section');
      const counts = await page.locator('.transcript-section .transcript-body').evaluateAll((bodies) =>
        bodies.map((body) => (body.textContent ?? '').trim().split(/\s+/).filter(Boolean).length),
      );
      for (const count of counts) {
        maxWords = Math.max(maxWords, count);
        expect(count, `${id} transcript`).toBeLessThanOrEqual(70);
      }
      const contentCount = await page.locator('.transcript-section[data-kind="content"]').count();
      expect(contentCount, id).toBe(4);
      await expect(page.locator('.animated-code')).toHaveAttribute('data-steps', /^[1-4]$/);
    }
    expect(maxWords).toBeLessThanOrEqual(70);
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

  test('checkpoint progress, reload and next chapter work', async ({ page }) => {
    await page.goto('/#/lesson/bridge');
    await page.getByRole('button', { name: /Outline:/ }).click();
    await expect(page.locator('.outline-row')).toHaveCount(6);
    await page.locator('.outline-row').last().click();
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-section-kind', 'checkpoint');
    await expect(page.locator('.command-section')).toContainText('blood check');

    const options = page.locator('.quiz-option');
    await options.nth(0).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Not quite');

    await options.nth(2).click();
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    await expect(page.locator('.feedback')).toContainText('Correct. Lesson complete.');
    await expect(page.locator('.explanation')).toContainText('fails');
    await expect(page.locator('.confetti-layer')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('study-progress-blood'))).toContain('"bridge":true');

    await page.reload();
    await expect(page.locator('.chapter-page')).toHaveAttribute('data-section-kind', 'checkpoint');
    await expect(page.locator('.explanation')).toBeVisible();
    expect(await page.locator('.quiz-option.is-correct').count()).toBeGreaterThan(0);
    await expect(page.locator('.chapter-nav-next')).toBeVisible();
    await page.goto('/');
    await expect(page.locator('.lesson-row').first().locator('.chapter-row-count')).toHaveText('Done');
    await page.locator('.lesson-row').first().click();
    await page.locator('.chapter-nav-next').click();
    await expect(page.locator('.bar-title')).toHaveText('Projects, namespaces & packages');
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
        const runButton = page.locator('.bar-action.is-run');
        if ((await runButton.count()) > 0) {
          await runButton.click();
          const output = page.locator('.code-output .run-output').first();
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
