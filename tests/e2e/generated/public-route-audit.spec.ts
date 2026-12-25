import AxeBuilder from '@axe-core/playwright';
import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '../fixtures';

const hidden = new Set(
  JSON.parse(readFileSync('src/data/robots.json', 'utf8'))
    .filter((robot: { hidden?: boolean }) => robot.hidden)
    .map((robot: { route: string }) => robot.route),
);
const strictAxeRoutes = new Set(['/', '/faq', '/robots/overview', '/search']);
const contentRoutes = readdirSync('src/content/pages')
  .filter(file => file.endsWith('.json'))
  .map(file => JSON.parse(readFileSync('src/content/pages/' + file, 'utf8')).route as string)
  .filter(route => !hidden.has(route))
  .sort();
const reviewScreens = new Set(['/', '/about-the-team', '/sponsors', '/robots/overview', '/robots/2024', '/robots/2025']);

for (const path of [...contentRoutes, '/search']) {
  const route = path === '/' ? './' : './' + path.slice(1) + '/';
  test('public route audit: ' + path, async ({ page, baseURL }, testInfo) => {
    test.skip(path === '/search' && process.env.PW_DEV === '1', 'Pagefind requires the production build.');
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(new URL(route, baseURL!).href);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page).not.toHaveTitle('');
    await expect(page.locator('main :is(h1,h2):visible').first()).toBeVisible();
    expect(await page.locator('main img:not([alt])').count()).toBe(0);

    // All additional routes now have a verified clean WCAG A/AA scan.
    // Keep the detailed attachments and enforce zero new or existing violations.
    if (!strictAxeRoutes.has(path)) {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      await testInfo.attach('accessibility-results', {
        body: JSON.stringify({ route: path, violations: results.violations }, null, 2),
        contentType: 'application/json',
      });
      if (results.violations.length) {
        testInfo.annotations.push({
          type: 'accessibility-review',
          description: results.violations.map(v => v.id + ': ' + v.nodes.length).join('; '),
        });
      }
      expect(results.violations, 'automated WCAG violations on ' + path).toEqual([]);
    }

    // Review artifacts for the pages affected by image/layout work. There is no
    // approved screenshot baseline for these pages yet; do not generate one in CI.
    if (reviewScreens.has(path)) {
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toBeInViewport();
      const geometry = await page.evaluate(() => ({
        viewport: { width: innerWidth, height: innerHeight },
        documentWidth: document.documentElement.scrollWidth,
        visibleImages: [...document.querySelectorAll('main img')]
          .map(img => ({ src: (img as HTMLImageElement).currentSrc, rect: img.getBoundingClientRect().toJSON() }))
          .filter(img => img.rect.width > 0 && img.rect.height > 0 && img.rect.bottom > 0 && img.rect.top < innerHeight),
      }));
      await testInfo.attach('layout-geometry', { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
      await testInfo.attach('viewport-review', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
      // Assert horizontal containment, not exact pixel positions. The selected
      // pages have no intentional off-viewport artwork in the reduced-motion view.
      expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewport.width + 1);
      for (const image of geometry.visibleImages) {
        expect(image.rect.left, image.src).toBeGreaterThanOrEqual(-1);
        expect(image.rect.right, image.src).toBeLessThanOrEqual(geometry.viewport.width + 1);
      }
    }
  });
}
