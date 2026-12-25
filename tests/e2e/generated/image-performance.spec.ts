import { test, expect } from '../fixtures';
test.skip(process.env.PW_DEV === "1", "Optimized image variants are generated in the production build.");

test('robot cards download responsive photos without changing the card layout', async ({ page }) => {
  await page.goto('robots/overview/');
  const cards = page.locator('.robot-summary img');
  const first = cards.first();
  await expect(first).toHaveAttribute('loading', 'eager');
  await expect(first).toHaveAttribute('fetchpriority', 'high');
  await expect(cards.nth(1)).toHaveAttribute('loading', 'lazy');
  await expect(first).toHaveAttribute('srcset', /assets\/optimized\/.*\.webp \d+w/);
  const photo = await first.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return { url: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight, fit: getComputedStyle(image).objectFit };
  });
  expect(photo.url).toContain('/assets/optimized/');
  expect(photo.width).toBeGreaterThan(0);
  expect(photo.height).toBeGreaterThan(0);
  expect(photo.fit).toBe('cover');
});

test('home hero uses compressed backgrounds and the about photo reserves space', async ({ page }) => {
  await page.goto('./');
  const background = await page.locator('main .section').first().evaluate(el => getComputedStyle(el).backgroundImage);
  expect(background).toMatch(/assets\/optimized\/.*\.webp/);
  const urls = [...background.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1]);
  for (const url of urls) {
    const response = await page.request.get(url);
    expect(response.ok()).toBeTruthy();
  }
  await page.goto('about-the-team/');
  const photo = page.locator('main img').first();
  await expect(photo).toHaveAttribute('width', /^\d+$/);
  await expect(photo).toHaveAttribute('height', /^\d+$/);
  await photo.scrollIntoViewIfNeeded();
  expect(await photo.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return image.naturalWidth > 0 && image.naturalHeight > 0;
  })).toBe(true);
});

test('preview disables caching and the Open House portrait is still upright', async ({ page }) => {
  const response = await page.goto('outreach/2019/');
  expect(response?.headers()['cache-control']).toContain('no-store');
  const photo = page.locator('#open-house img');
  await photo.scrollIntoViewIfNeeded();
  const image = await photo.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    return { url: element.currentSrc, width: element.naturalWidth, height: element.naturalHeight };
  });
  expect(image.height).toBeGreaterThan(image.width);
  expect(image.url).toContain('/assets/optimized/');
  const asset = await page.request.get(image.url);
  expect(asset.headers()['cache-control']).toContain('no-store');
});

test('full-width robot photo selects the viewport-sized candidate', async ({ page }) => {
  await page.goto('robots/2024/');
  const photo = page.locator('.robot-finale-photo');
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAttribute('sizes', '100vw');
  const selected = await photo.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return { current: image.currentSrc, original: image.src };
  });
  expect(selected.current).not.toBe(selected.original);
});

test('high-density sponsor image does not exceed the original responsive transfer', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  try {
    const page = await context.newPage();
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL!).origin ? route.continue() : route.abort());
    await page.goto(baseURL!);
    const logo = page.locator('main img[src*="Piedmont_Makers_logo"]').first();
    await logo.scrollIntoViewIfNeeded();
    const url = await logo.evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      return image.currentSrc;
    });
    const response = await page.request.get(url);
    expect(response.ok()).toBeTruthy();
    expect((await response.body()).length).toBeLessThanOrEqual(31161);
  } finally {
    await context.close();
  }
});
