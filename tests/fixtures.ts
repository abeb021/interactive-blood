import { test as base, expect } from '@playwright/test';

type GuardFixtures = { _consoleGuard: void };

export const test = base.extend<GuardFixtures>({
  _consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });
      await use();
      expect(errors, 'browser console and page errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
