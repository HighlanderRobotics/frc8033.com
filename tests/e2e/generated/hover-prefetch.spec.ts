import { test, expect } from '../fixtures';
import type { Page } from '@playwright/test';

// Astro uses rel=prefetch in Chromium and a low-priority fetch fallback in
// browsers without support. Some engines defer link-hint requests.
function probe(page: Page) {
  const requests: string[] = [];
  page.on('request', request => {
    if (!request.isNavigationRequest() && request.method() === 'GET') requests.push(request.url());
  });
  return async (url: string) => Math.max(
    requests.filter(request => request === url).length,
    await page.locator('link[rel="prefetch"][href="' + url + '"]').count(),
  );
}

async function robotLink(page: Page) {
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  if (await toggle.isVisible()) await toggle.click();
  await page.locator('header details').filter({ has: page.locator('summary', { hasText: /^Robots$/ }) }).locator('summary').click();
  return page.getByRole('link', { name: 'All Robots', exact: true });
}

test('deliberate hover warms a public page once without navigating', async ({ page, baseURL }) => {
  const count = probe(page);
  await page.goto('./');
  const destination = new URL('robots/overview/', baseURL).href;
  const link = await robotLink(page);
  expect(await count(destination)).toBe(0);
  // A brief pointer crossing should not issue a request.
  await link.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await link.dispatchEvent('pointerout', { pointerType: 'mouse', bubbles: true });
  await page.waitForTimeout(150);
  expect(await count(destination)).toBe(0);
  await link.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await expect.poll(() => count(destination)).toBe(1);
  await expect(page).toHaveURL(baseURL!);
  await link.dispatchEvent('pointerout', { pointerType: 'mouse', bubbles: true });
  await link.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await page.waitForTimeout(150);
  await expect.poll(() => count(destination)).toBe(1);
  await link.click();
  await expect(page).toHaveURL(destination);
});

test('keyboard focus warms a public link but ignores external and private destinations', async ({ page, baseURL }) => {
  const count = probe(page);
  await page.goto('./');
  const link = await robotLink(page);
  await link.focus();
  await expect.poll(() => count(new URL('robots/overview/', baseURL).href)).toBe(1);
  await page.evaluate(() => {
    for (const [id, href] of [['outside', 'https://example.com/'], ['admin', new URL('admin/', document.baseURI).href], ['file', new URL('assets/document.pdf', document.baseURI).href], ['query', new URL('robots/overview/?q=test', document.baseURI).href]]) {
      const link = document.createElement('a');
      link.id = id; link.href = href; link.textContent = id;
      document.body.append(link);
    }
  });
  for (const id of ['outside', 'admin', 'file', 'query']) {
    await page.locator('#' + id).dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
    await page.waitForTimeout(150);
    expect(await count(await page.locator('#' + id).evaluate((link: HTMLAnchorElement) => link.href))).toBe(0);
  }
});

test('data saver skips speculative loading', async ({ page, baseURL }) => {
  const count = probe(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' }, configurable: true });
  });
  await page.goto('./');
  await (await robotLink(page)).dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await page.waitForTimeout(180);
  expect(await count(new URL('robots/overview/', baseURL).href)).toBe(0);
});
