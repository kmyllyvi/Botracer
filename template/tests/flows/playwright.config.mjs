// Scripted flows (QA module, card `flows`). Run through node harness/bin/flows.mjs, which sets
// FLOWS_BASE_URL from harness/qa.json and hands reds to test-failure triage.
// Needs: npm i -D @playwright/test && npx playwright install chromium
import { defineConfig } from '@playwright/test';

if (!process.env.FLOWS_BASE_URL) throw new Error('FLOWS_BASE_URL is not set: run node harness/bin/flows.mjs, or set it to where the app runs');

export default defineConfig({
  testDir: '.',
  timeout: 30_000,
  retries: 0, // a flaky flow is a red to triage, not something a retry hides
  reporter: [['list'], ['junit', { outputFile: '../../test-results/flows/junit.xml' }]],
  outputDir: '../../test-results/flows/artifacts',
  use: {
    baseURL: process.env.FLOWS_BASE_URL,
    channel: process.env.FLOWS_CHANNEL || undefined, // e.g. "chrome" to use the installed Chrome
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
