import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const pageHtml = await readFile(new URL('./creator.html', import.meta.url), 'utf8');

export async function fixtureBrowser(profile, config = {}) {
  const context = await chromium.launchPersistentContext(profile, {
    headless: true, chromiumSandbox: true, viewport: { width: 1040, height: 620 },
  });
  await context.addInitScript((settings) => { window.fixtureConfig = settings; }, config);
  // Serve the synthetic editor through Playwright. No request in this test reaches Xiaohongshu.
  await context.route('**/*', (route) => {
    if (route.request().url().startsWith('https://creator.xiaohongshu.com/publish/publish?')) {
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: pageHtml });
    }
    return route.abort();
  });
  return context;
}
