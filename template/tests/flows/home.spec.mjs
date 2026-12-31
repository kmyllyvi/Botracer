// The first scripted flow: the home screen opens. Add one file per main screen or journey
// (sign in, the main task, pay): what a user does, and what they must see. Keep each flow
// short and fixed; it runs the same way every time. See harness/playbooks/flows.md.
import { test, expect } from '@playwright/test';

test('home screen opens without an error', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('/');
  expect(res?.status(), 'the page answered').toBeLessThan(400);
  await expect(page).toHaveTitle(/\S/);
  await expect(page.locator('body')).toBeVisible();
  expect(errors, 'no uncaught error in the page').toEqual([]);
});
