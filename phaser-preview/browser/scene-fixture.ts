import type { Page } from '@playwright/test';

// Add the scene reference to the diagnostic object in this test page's response only.
export async function captureScene(page: Page) {
  await page.route('**/*.js', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/__pq:\s*\{/, '__pq:{scene:this,');
    await route.fulfill({ response, body });
  });
}
