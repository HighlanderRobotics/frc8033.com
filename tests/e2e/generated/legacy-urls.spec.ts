import { readFileSync } from 'node:fs';
import { test, expect } from '../fixtures';
import { site, basePath } from '../../../config/site.mjs';
import { hiddenRobotRoutes, siteAliases } from '../../../src/lib/robot-publication.mjs';

const robots: { name: string; year: number; route: string; legacyRoute: string; hidden?: boolean }[] =
  JSON.parse(readFileSync('src/data/robots.json', 'utf8'));
const live = JSON.parse(readFileSync('docs/url-compatibility/live-site.json', 'utf8'));
const archive = JSON.parse(readFileSync('archive/2026-11-05/manifest.json', 'utf8'));
const legacy = JSON.parse(readFileSync('src/data/legacy-routes.json', 'utf8'));
const aliases = siteAliases(robots, legacy);
const hidden = hiddenRobotRoutes(robots);
const routes = [...new Set<string>([...live.pages, ...archive.pages].map(page => page.route).concat([...aliases.keys()]))];

test('every original public page accepts old and directory URLs', async ({ request, baseURL }) => {
  for (const route of routes) {
    const suffix = route === '/' ? '' : route.slice(1) + '/';
    const destination = aliases.get(route);
    const canonical = new URL(basePath + (destination ? destination.slice(1) + '/' : suffix), site).href;
    for (const path of new Set([suffix, suffix.replace(/\/$/, '')])) {
      const response = await request.get(new URL(path, baseURL!).href);
      expect(response.status(), route).toBe(200);
      const html = await response.text();
      if (destination) expect(html, route).toContain('content="noindex"');
      else expect(html, route).toContain(`data-page="${route}"`);
      expect(html, route).toContain(`rel="canonical" href="${canonical}"`);
    }
  }
});

test('legacy bookmark retains its query and fragment', async ({ page, baseURL }) => {
  for (const [from, target] of aliases) {
    await page.goto(new URL(from.slice(1) + '?from=bookmark#main', baseURL!).href);
    await expect(page.locator('main')).toHaveAttribute('data-page', target);
    expect(new URL(page.url()).pathname).toBe(basePath + target.slice(1) + '/');
    expect(new URL(page.url()).search).toBe('?from=bookmark');
    expect(new URL(page.url()).hash).toBe('#main');
  }
});

test('robot catalog links each season year and Banshee keeps the revised competition summary', async ({ page, baseURL }) => {
  await page.goto('./robots/overview/');
  for (const { year, name, route } of robots) {
    const card = page.getByRole('link').filter({ has: page.getByRole('heading', { name, exact: true }) });
    if (hidden.has(route)) { await expect(card).toHaveCount(0); continue; }
    await expect(card).toHaveAttribute('href', basePath + 'robots/' + year + '/');
    await expect(card.locator('img')).toHaveCSS('object-fit', 'cover');
    await expect(card.locator('a, button')).toHaveCount(0);
  }
  await page.getByRole('link').filter({ has: page.getByRole('heading', { name: 'Banshee', exact: true }) }).locator('img').click();
  await expect(page).toHaveURL(new URL('robots/2024/', baseURL!).href);
  await expect(page.locator('main')).toContainText('Milstein Division finals');
  await expect(page.locator('main')).not.toContainText('Banshee lead us');
});


test('the former competitions page opens the robot cards with results', async ({page, baseURL}) => {
  await page.goto('./competitions-and-awards/?ref=bookmark');
  await expect(page).toHaveURL(new URL('robots/overview/?ref=bookmark#competitions', baseURL!).href);
  await expect(page.getByRole('heading', {name:'Meet Our Robots',exact:true})).toBeVisible();
  const wisp = page.locator('#competitions a.robot-summary').filter({has:page.getByRole('heading', {name:'Wisp', exact:true})});
  await expect(wisp.locator('.competition-awards li').filter({hasText:'FIRST Impact Award'})).toBeVisible();
  await expect(wisp.locator('.competition-awards')).not.toContainText('San Francisco District Event');
  await wisp.click();
  await expect(page).toHaveURL(new URL('robots/2026/', baseURL!).href);
  const results = page.getByRole('region', {name:'Competitions and Awards'});
  await expect(results).toContainText('FIRST Impact Award');
  await expect(results.getByRole('link', {name:/San Francisco/})).toHaveAttribute('href', 'https://www.thebluealliance.com/event/2026casnf');
});

test('About shows the banner display beside the team story on wide screens', async ({page}) => {
  await page.goto('./about-the-team/');
  const awards = page.getByRole('complementary', {name:'Blue Banners'});
  await expect(awards).toBeVisible();
  await expect(awards.getByRole('link', {name:/FIRST Impact Award/})).toHaveCount(2);
  await expect(awards.getByRole('link', {name:/2024.*FIRST Impact Award/})).toBeVisible();
  const layout = await page.locator('.about-story').evaluate(story => {
    const sidebar = story.querySelector('aside')!.getBoundingClientRect();
    const team = story.querySelector('.about-team')!.getBoundingClientRect();
    return {width:innerWidth, beside:sidebar.right < team.left, above:sidebar.bottom < team.top};
  });
  expect(layout.width > 740 ? layout.beside : layout.above).toBe(true);
});


test('student executives and mentors share Meet the Team with working old links', async ({page, baseURL}) => {
  await page.goto('./our-members/');
  await expect(page).toHaveURL(new URL('meet-the-team/#student-executives', baseURL!).href);
  await expect(page.getByRole('heading', {name:'Meet the Team',exact:true})).toBeVisible();
  await expect(page.locator('#student-executives .team-profile h3').first()).toBeVisible();
  await expect(page.locator('.team-directory-nav')).toHaveCount(0);
  await expect(page.locator('#student-executives .team-profile h3')).toHaveCount(3);
  await expect(page.locator('#mentors .team-profile h3').first()).toBeVisible();
  await page.goto('./mentors/');
  await expect(page).toHaveURL(new URL('meet-the-team/#mentors', baseURL!).href);
});
