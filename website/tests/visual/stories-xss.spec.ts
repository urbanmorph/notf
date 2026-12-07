import { expect, test } from '@playwright/test';

/**
 * Story bodies are Markdown rendered with marked, which passes raw HTML through.
 * A story row carrying markup must render as content, never run script.
 */
const MALICIOUS_STORY = {
  slug: 'xss-probe',
  file_type: 'story',
  status: 'active',
  city: 'Bengaluru',
  created_at: '2026-01-01T00:00:00Z',
  metadata: {
    title: 'XSS probe',
    city: 'Bengaluru',
    themes: ['Community'],
    excerpt: 'Probe',
    content:
      '**Safe bold**\n\n<img src="x" onerror="window.__xss = 1">\n\n<script>window.__xss = 2</script>\n\n[link](javascript:window.__xss=3)',
    youtube_url: null,
  },
};

test('story Markdown is sanitised before rendering', async ({ page }) => {
  await page.route('**/rest/v1/file_metadata**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify([MALICIOUS_STORY]),
    }),
  );

  await page.goto('/stories/', { waitUntil: 'networkidle' });
  const content = page.locator('.story-content').first();
  await expect(content.locator('strong')).toHaveText('Safe bold');

  expect(await page.evaluate(() => (window as any).__xss)).toBeUndefined();
  await expect(content.locator('[onerror], script')).toHaveCount(0);
  await expect(content.locator('a[href^="javascript:"]')).toHaveCount(0);
});
