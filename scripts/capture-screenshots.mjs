import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: resolve('fixtures/browser/vite.config.ts'),
  logLevel: 'warn',
  server: {
    host: '127.0.0.1',
    port: 0,
    strictPort: true,
  },
});
await server.listen();
const fixtureUrl = server.resolvedUrls?.local[0];
if (fixtureUrl === undefined) throw new Error('Screenshot fixture did not report its local URL.');

let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({
    colorScheme: 'light',
    deviceScaleFactor: 1,
    viewport: { width: 1280, height: 800 },
  });
  await page.goto(fixtureUrl);
  await page.locator('body[data-fixture-ready="true"]').waitFor();
  await page.getByText('navigation.headingTrue', { exact: true }).waitFor();

  await page.screenshot({
    animations: 'disabled',
    path: 'assets/screenshots/00-admin-hero.png',
  });

  // The App Store asks for 1280 by 800. The remaining shots leave out the Admin
  // navigation, so the panel gets the whole width.
  await page.locator('.sidebar, .plugin-list').evaluateAll((elements) => {
    for (const element of elements) element.style.display = 'none';
  });
  await page.locator('.config-column').evaluate((element) => {
    element.style.flex = '1 1 auto';
    element.style.maxWidth = '1120px';
    element.style.marginInline = 'auto';
  });

  const captureFrom = async (target, path) => {
    await target.evaluate((element) => {
      element.style.scrollMarginBlockStart = '16px';
      element.scrollIntoView({ block: 'start' });
    });
    await page.mouse.move(0, 0);
    await page.screenshot({ animations: 'disabled', caret: 'hide', path });
  };

  await captureFrom(page.locator('[data-snui-root]'), 'assets/screenshots/01-config-panel.png');

  const notRecommended = page.getByText(/Detected but not recommended/);
  await notRecommended.click();
  await captureFrom(notRecommended, 'assets/screenshots/02-not-recommended.png');

  await notRecommended.click();
  const combinedRow = page.locator('[data-detected-path-row]', {
    hasText: 'navigation.speedOverGround',
  });
  await combinedRow
    .getByRole('button', { name: 'Tune settings for navigation.speedOverGround' })
    .click();
  await combinedRow
    .getByRole('button', { name: 'Advanced settings for navigation.speedOverGround' })
    .click();
  await captureFrom(combinedRow, 'assets/screenshots/03-tune.png');
} finally {
  await browser?.close();
  await server.close();
}
