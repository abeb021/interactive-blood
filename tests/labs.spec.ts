import { test, expect } from './fixtures';

test.describe('labs', () => {
  test('translation lab highlights Go and Blood and steps through lines', async ({ page }) => {
    await page.goto('/#/labs/translator');
    await expect(page.locator('.tl-pane')).toHaveCount(2);
    await expect(page.locator('.tl-code .tk-k').first()).toBeVisible();
    expect(await page.locator('.tl-code').first().evaluate((el) => getComputedStyle(el).fontSize)).toBe('14.5px');

    await page.locator('.lab-bar select').selectOption('errors');
    await page.getByRole('tab', { name: /handles it/ }).click();
    await expect(page.locator('.tl-step-body h3')).toContainText(/handles/i);
    await expect(page.locator('.tl-line.is-active')).toHaveCount(2);
  });

  test('overflow lab covers wrapping, checked, traps and stepping', async ({ page }) => {
    await page.goto('/#/labs/overflow');
    const modes = page.getByRole('group', { name: 'Overflow handling' });
    await modes.getByRole('button', { name: /wrapping_/ }).click();
    await expect(page.locator('.ov-value')).toHaveText('0');
    await expect(page.locator('.ov-result .field-label')).toContainText('wrapping_add');

    await page.locator('#ov-example').selectOption({ label: 'i8: -128 - 1' });
    await expect(page.locator('.ov-value')).toContainText('Trap: integer_overflow');

    await modes.getByRole('button', { name: /checked_/ }).click();
    await expect(page.locator('.ov-value')).toHaveText('0');
    await expect(page.locator('.ov-result .field-label')).toContainText('.None ?? 0');

    await page.locator('#ov-example').selectOption({ label: 'u64: 7 / 0' });
    await expect(page.locator('.ov-value')).toContainText('Trap: division_by_zero');

    await page.locator('#ov-example').selectOption({ label: 'u64: 20 / 6' });
    await page.getByLabel('Increase b by 1').click();
    await expect(page.locator('.ov-expr code')).toContainText('20u64 / 7u64');
    await expect(page.locator('.ov-value')).toHaveText('2');
  });

  test('ownership lab triggers move, view and borrow errors', async ({ page }) => {
    await page.goto('/#/labs/ownership');
    await page.getByRole('button', { name: /push through a read borrow/ }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('cannot_mutate_immutable_borrow');

    await page.getByRole('button', { name: /let first = names\[0\]/ }).click();
    await page.getByRole('button', { name: /add_guest\(mut names\)/ }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('live_view');

    await page.getByRole('button', { name: /drop first/ }).click();
    await page.getByRole('button', { name: /seal\(move names\)/ }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('Accepted:');
    await expect(page.locator('.ol-verdict strong')).toContainText('moved');
    await expect(page.locator('.ol-var-state').first()).toHaveText('Moved');

    await page.getByRole('button', { name: /names\.len\(\)/ }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('use_after_move');

    await page.getByRole('button', { name: /^names = / }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('Accepted:');
    await page.getByRole('button', { name: /^names\.clone\(\)/ }).click();
    await page.getByRole('button', { name: /backup\.push/ }).click();
    await expect(page.locator('.ol-verdict strong')).toContainText('Accepted:');
    await expect(page.locator('.ol-layout')).toContainText('backup');
  });

  test('failure lab switches handlers and reports an unhandled failure', async ({ page }) => {
    await page.goto('/#/labs/failures');
    await expect(page.locator('.fl-code .tk-k').first()).toBeVisible();
    expect(await page.locator('.fl-code-body').evaluate((el) => getComputedStyle(el).fontSize)).toBe('14px');

    await page.locator('.text-options').getByRole('button', { name: '12', exact: true }).click();
    await expect(page.locator('.fl-steps')).toContainText('TooYoung');
    await expect(page.locator('.fl-steps')).toContainText('Not reached');

    const handler = page.getByRole('group', { name: 'Handler' });
    await handler.getByRole('button', { name: 'catch', exact: true }).click();
    await expect(page.locator('.fl-output')).toHaveText('"too young: 12"');

    await handler.getByRole('button', { name: 'try → Result', exact: true }).click();
    await expect(page.locator('.fl-output')).toHaveText('.Err(TooYoung { age: 12 })');

    await page.locator('.check input').check();
    await expect(page.locator('.compile-state')).toHaveText('Rejected: unhandled_failure');
    await expect(page.locator('.compile-error')).toBeVisible();
  });

  test('service wiring lab toggles needs, layers and callers', async ({ page }) => {
    await page.goto('/#/labs/services');
    await expect(page.locator('.svc-status strong')).toHaveText('Compiled.');
    await expect(page.locator('.svc-output')).toContainText('page_size() => 50');
    await expect(page.locator('.svc-codeblock .tk-k').first()).toBeVisible();

    await page.locator('.svc-service .check input').first().uncheck();
    await expect(page.locator('.svc-status strong')).toHaveText('Rejected by service_wiring.');
    await page.locator('.svc-service .check input').first().check();

    await page.getByRole('tab', { name: 'in_usd()', exact: true }).click();
    await expect(page.locator('.svc-status strong')).toHaveText('Compiled.');
    await expect(page.locator('.svc-output')).toContainText('in_usd(8.0, "EUR") => 10.0');

    await page.getByRole('group', { name: 'Caller' }).getByRole('button', { name: 'Main', exact: true }).click();
    await expect(page.locator('.svc-status strong')).toHaveText('Missing layer for Rates.');

    await page.getByRole('group', { name: 'Caller' }).getByRole('button', { name: 'Test block', exact: true }).click();
    await page.getByRole('tab', { name: 'report()', exact: true }).click();
    await expect(page.locator('.svc-status strong')).toHaveText('Compiled.');
    await expect(page.locator('.svc-output')).toContainText('page_size=50');
  });

  test('model lab proves, finds a counterexample and resets exploration', async ({ page }) => {
    await page.goto('/#/labs/model');
    await expect(page.locator('.mdl-verdict h3')).toHaveText('Proved');

    await page.getByRole('switch').click();
    await expect(page.locator('.mdl-verdict h3')).toHaveText('Violated');
    await expect(page.locator('.mdl-path ol')).toContainText('inner');
    await expect(page.locator('.mdl-path ol')).toContainText('outer');

    await page.getByRole('button', { name: 'Reset exploration' }).click();
    await expect(page.locator('.mdl-verdict h3')).toContainText('Exploring');
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.locator('.mdl-verdict h3')).toHaveText('Violated');

    await page.locator('.mdl-details summary').click();
    await expect(page.locator('.mdl-details .tk-k').first()).toBeVisible();
  });
});
