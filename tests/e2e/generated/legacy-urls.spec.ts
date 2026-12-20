import { readFileSync } from 'node:fs';
import { test, expect } from '../fixtures';
import { site, basePath } from '../../../config/site.mjs';

const live = JSON.parse(readFileSync('docs/url-compatibility/live-site.json', 'utf8'));
const archive = JSON.parse(readFileSync('archive/2026-11-05/manifest.json', 'utf8'));
const routes = [...new Set<string>([...live.pages, ...archive.pages].map(page => page.route))];
const legacyRoutes: Record<string, string> = JSON.parse(readFileSync('src/data/legacy-routes.json', 'utf8'));

test('every original public page accepts old and directory URLs', async ({ request, baseURL }) => {
  for (const route of routes) {
    const suffix = route === '/' ? '' : route.slice(1) + '/';
    const destination = legacyRoutes[route] ?? route;
    const canonicalSuffix = destination === '/' ? '' : destination.slice(1) + '/';
    const canonical = new URL(basePath + canonicalSuffix, site).href;
    for (const path of new Set([suffix, suffix.replace(/\/$/, '')])) {
      const response = await request.get(new URL(path, baseURL!).href);
      expect(response.status(), route).toBe(200);
      const html = await response.text();
      expect(html, route).toContain(`rel="canonical" href="${canonical}"`);
      if (destination === route) expect(html, route).toContain(`data-page="${route}"`);
    }
  }
});

test('renamed page bookmarks redirect with their query and fragment', async ({ page, baseURL }) => {
  for (const [from, destination] of Object.entries(legacyRoutes)) {
    await page.goto(new URL(from.slice(1) + '?from=bookmark#main', baseURL!).href);
    await expect(page).toHaveURL(new URL(destination.slice(1) + '/?from=bookmark#main', baseURL!).href);
    await expect(page.locator('main')).toHaveAttribute('data-page', destination);
  }
});
