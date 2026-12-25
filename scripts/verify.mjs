import { load } from 'cheerio';
import sharp from 'sharp';
import { readFile, access, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { site, basePath, website, applicationOpening } from '../config/site.mjs';
import { readPages } from './page-records.mjs';
import { pageBody } from '../src/lib/page-content.mjs';
import { formatPageTitle, isPageTitle, shortTitleForRoute } from '../src/lib/title-format.mjs';
import { parse as parseYaml } from 'yaml';
import { createPaths } from '../src/lib/paths.mjs';
import { hiddenRobotRoutes, legacyFragment, siteAliases } from '../src/lib/robot-publication.mjs';
const { withBase, withoutBase } = createPaths(basePath);
const m = JSON.parse(await readFile('archive/2026-11-05/manifest.json','utf8'));
const errors = []; let links = 0; let media = 0;
const pages = await readPages();
const robotData = JSON.parse(await readFile('src/data/robots.json','utf8'));
const tbaEvents = JSON.parse(await readFile('src/data/competition-tba.json', 'utf8'));
const mentorRoster = JSON.parse(await readFile('config/mentor-roster.json', 'utf8'));
const studentLeaders = JSON.parse(await readFile('config/student-executives.json', 'utf8'));
const bannerConfig = JSON.parse(await readFile('config/blue-banners.json', 'utf8'));
const competitionHistory = parseYaml(await readFile('src/content/competitions/history.yml', 'utf8'));
const hidden = hiddenRobotRoutes(robotData);
const visibleRobots = robotData.filter(robot => !hidden.has(robot.route));
const legacyRoutes = JSON.parse(await readFile('src/data/legacy-routes.json','utf8'));
const aliases = siteAliases(robotData, legacyRoutes);
const visiblePages = pages.filter(page => !hidden.has(page.route) && !aliases.has(page.route));
const routes = new Set([...visiblePages.map(p => p.route),'/search','/admin','/404']);
const live = JSON.parse(await readFile('docs/url-compatibility/live-site.json', 'utf8'));
for (const legacy of [...m.pages, ...live.pages]) {
  if (!routes.has(legacy.route) && !aliases.has(legacy.route)) errors.push(`Missing legacy URL: ${legacy.route}`);
}
for (const [legacy, route] of aliases) {
  if (!routes.has(route) || aliases.has(route) || routes.has(legacy)) errors.push(`Invalid legacy route: ${legacy} → ${route}`);
  const $ = load(await readFile('dist' + legacy + '/index.html', 'utf8'));
  if ($('link[rel=canonical]').attr('href') !== new URL(withBase(route + '/'), site).href ||
      $('meta[name=robots]').attr('content') !== 'noindex' || $('a').attr('href') !== withBase(route + '/') + legacyFragment(legacy) ||
      $('main[data-pagefind-body]').length) errors.push(`Invalid page redirect: ${legacy}`);
}
let renderedCompetitionRecords = 0;
let renderedAwards = 0;
let overviewAwardPills = 0;
for (const page of visiblePages) {
  const file = 'dist' + (page.route === '/' ? '/index.html' : page.route+'/index.html');
  const $ = load(await readFile(file,'utf8'));
  if (!$('main[data-pagefind-body]').length) errors.push(`${page.route}: missing search body`);
  if ($('title').text() !== formatPageTitle(shortTitleForRoute(page.route)) || $('meta[property="og:title"]').attr('content') !== formatPageTitle(shortTitleForRoute(page.route)) || page.description.length < 60 || page.description.includes('Meet the TeamFAQ')) errors.push(`${page.route}: missing descriptive metadata`);
  if (!$('link[rel=icon][href$="favicon.svg"]').length) errors.push(`${page.route}: missing branded favicon`);
  if (!$('script').toArray().some(el=>$(el).text().includes('prefers-color-scheme: dark'))) errors.push(`${page.route}: missing adaptive favicon`);
  if (page.route === '/outreach/2019') {
    const photo = $('#open-house img');
    const fallback = photo.attr('src') || '';
    if (!fallback.endsWith('IMG_0515.jpeg')) errors.push('Open House must retain the correctly oriented source');
    for (const candidate of (photo.attr('srcset') || '').split(/,\s*/).filter(Boolean)) {
      const [url, descriptor] = candidate.split(/\s+/);
      if (url === fallback) continue;
      if (!url.startsWith(withBase('/assets/optimized/'))) {
        errors.push('Open House must not use incorrectly oriented legacy derivatives');
        continue;
      }
      const info = await sharp('dist' + withoutBase(url)).metadata();
      if (info.width >= info.height || info.width !== Number(descriptor.slice(0, -1))) {
        errors.push('Open House optimized portrait has incorrect orientation or dimensions');
      }
    }
  }
  const seasons = $('header .nav-dropdown').filter((_, el) => $(el).find('summary').text().trim() === 'Outreach').find('a').slice(1).map((_,el)=>Number($(el).text().match(/\d{4}/)?.[0])).get();
  if (seasons.some((year,i)=>i && year > seasons[i-1])) errors.push(`${page.route}: outreach seasons out of order`);
  const robotYears = $('header .nav-dropdown').filter((_,el)=>$(el).find('summary').text().trim()==='Robots').find('a').slice(1).map((_,el)=>Number($(el).text().match(/\d{4}/)?.[0])).get();
  if (robotYears.join(',') !== visibleRobots.map(robot=>robot.year).sort((a,b)=>b-a).join(',')) errors.push(`${page.route}: robot menu missing entries or out of order`);
  if (page.route === '/contact') {
    const form = $('main form[data-contact-form]');
    if (form.length !== 1 || form.find('[required][name]').length !== 3 || !$(`main a[href="mailto:${website.contactEmail}"]`).length || $('main iframe').length) {
      errors.push('Contact page must include the native form and direct email alternative');
    }
  }
  if (page.route === '/robots/2026' && $('[data-robot-viewer]').length) {
    errors.push('Wisp page must not render the retired 3D viewer');
  }
  if (page.route === '/robots/overview') {
    for (const robot of visibleRobots) {
      const card = $('.robot-summary').filter((_,el)=>$(el).find('h2').text().trim() === robot.name);
      if (card.find('img').attr('src') !== withBase(robot.image)) errors.push('Mismatched overview photo: '+robot.name);
    }
    const robotRoutes = visiblePages.filter(p=>p.route.startsWith('/robots/') && p.route !== '/robots/overview');
    if ($('.robot-summary').length !== robotRoutes.length) errors.push('Robot overview does not include every robot');
    for (const robot of robotRoutes) if (!$(`a.robot-summary[href="${withBase(robot.route+'/')}"]`).length) errors.push('Robot overview missing '+robot.route);
  }
  if (page.route === '/robots/overview') {
    if ($('#competitions.robot-catalog').length !== 1) errors.push('Missing robot results catalog');
    overviewAwardPills = $('.robot-summary .robot-award-pills > li').toArray().reduce((sum, el) => {
      const count = Number($(el).attr('data-award-count'));
      if (!Number.isInteger(count) || count < 1 || $(el).find('.robot-award-count').text() !== 'x' + count) {
        errors.push('Invalid award count on a robot card');
      }
      return sum + count;
    }, 0);
  }
  const seasonRobot = visibleRobots.find(robot => robot.route === page.route);
  if (seasonRobot) {
    const season = $('#competitions.competition-season');
    if (season.length !== 1 || Number(season.attr('data-season')) !== seasonRobot.year) {
      errors.push(page.route + ': missing or mismatched competition season');
    }
    const expectedLinks = Object.values(tbaEvents[seasonRobot.year] ?? {})
      .map(code => 'https://www.thebluealliance.com/event/' + code).sort();
    const renderedLinks = season.find('a.competition-tba').map((_,el) => $(el).attr('href')).get().sort();
    if (JSON.stringify(expectedLinks) !== JSON.stringify(renderedLinks)) errors.push(page.route + ': competition links do not match the verified TBA events');
    if (season.find('time').toArray().some(el => !/^[A-Z][a-z]+ 20\d{2}$/.test($(el).text()))) {
      errors.push(page.route + ': competition dates must spell out the month');
    }
    renderedAwards += season.find('.competition-awards > li').length;
    renderedCompetitionRecords += season.find('.competition-card, .competition-awards > li').length;
  }
  if (page.route === '/outreach/overview') {
    const outreachPages = pages.filter(p => p.route.startsWith('/outreach/') && p.route !== page.route);
    if ($('a.outreach-card').length !== outreachPages.length) errors.push('Outreach overview missing a season');
    for (const season of outreachPages) if (!$(`a.outreach-card[href="${withBase(season.route+'/')}"]`).length) errors.push('Outreach overview missing '+season.route);
  }
  if (page.route === '/' && ($('main .paddo-feature, main .section-6, main .section-7 a').length ||
      $('.section-7 .heading-4').text() !== 'Applications have closed' ||
      $('.section-7 .text-block-3').text() !== applicationOpening)) {
    errors.push('Homepage must omit the Paddo feature and show that applications have closed');
  }
  const firstIntro = $('main .first-intro');
  if (page.route === '/') {
    if (firstIntro.length !== 1 || firstIntro.find('h2').text() !== 'What is FIRST®?' ||
        firstIntro.find('p').length !== 3 || firstIntro.find('iframe[title]').length !== 1 ||
        !firstIntro.next().find('.homepage-sponsors').length) errors.push('Home must introduce FIRST before sponsors');
  } else if (firstIntro.length) {
    errors.push(`${page.route}: FIRST introduction belongs on Home only`);
  }
  if (page.route === '/meet-the-team') {
    const mentors = $('#mentors .team-profile h3').map((_,el) => $(el).text().trim()).get();
    const expectedMentors = mentorRoster.mentors.map(entry => entry.name);
    if (!expectedMentors.length || new Set(expectedMentors).size !== expectedMentors.length ||
        JSON.stringify(mentors) !== JSON.stringify(expectedMentors)) errors.push('Meet the Team has the wrong mentor roster');
    const executives = $('#student-executives .team-profile h3').map((_, el) => $(el).text()).get();
    if (JSON.stringify(executives) !== JSON.stringify(studentLeaders.executives.map(entry => entry.name))) errors.push('Meet the Team has the wrong executives');
    if ($('.team-directory-nav').length) errors.push('Meet the Team should not show jump buttons');

  }
  if (page.route === '/about-the-team') {
    if ($('.about-kicker, .about-awards > :not(.about-banners)').length) errors.push('About should show only the banners, without surrounding labels');
    const banners = $('.about-banners .about-banner');
    if (banners.length !== bannerConfig.banners.length) errors.push('About page did not render all configured blue banners');
    for (const [index,banner] of bannerConfig.banners.entries()) {
      if (banners.eq(index).attr('href') !== 'https://www.thebluealliance.com/event/' + banner.eventCode ||
          !banners.eq(index).text().includes(banner.award)) errors.push('Incorrect blue banner: ' + banner.eventCode);
    }
    for (const [key,value] of Object.entries(website.statistics)) {
      const matches = $(`main [data-site-value="${key}"]`).toArray();
      if (!matches.length || matches.some(el => $(el).text() !== value)) errors.push(`About page statistic does not use config: ${key}`);
    }
  }
  if ($('main').attr('data-page') !== page.route) errors.push(`${page.route}: deployment base leaked into styling route`);
  if ($('main h1').length !== 1) errors.push(`${page.route}: expected one main heading`);
  if ($('header details.nav-dropdown').length !== 3) errors.push(`${page.route}: expected three native navigation dropdowns`);
  if (!$('header button[aria-controls="primary-navigation"]').length) errors.push(`${page.route}: missing mobile navigation control`);
  if ($('main a.w-button[href="#"]').length) errors.push(`${page.route}: placeholder action button`);
  if ($('main .lottie-animation').length) errors.push(`${page.route}: unsupported Webflow animation`);
  if (!$('footer, .footer-dark').length) errors.push(`${page.route}: missing footer`);
  if ($('script[src*="webflow"]').length) errors.push(`${page.route}: legacy runtime retained`);
  for (const el of $('a[href]').toArray()) {
    const href = $(el).attr('href');
    if (href.startsWith('/') && !href.startsWith('//')) {
      links++;
      const route = withoutBase(href.split(/[?#]/)[0]);
      if (aliases.has(route)) errors.push(`${page.route}: legacy route link ${href}`);
      if (!routes.has(route)) { try { await access('dist'+route); } catch { errors.push(`${page.route}: broken link ${href}`); } }
    }
  }
  const urls = $('[src],[href],[srcset]').toArray().flatMap(el => ['src','href','srcset'].flatMap(attr => ($(el).attr(attr)||'').split(/,\s+/).map(s=>s.split(/\s+/)[0]))).filter(u=>u.startsWith(withBase('/assets/')));
  for (const url of urls) { media++; try { await access('dist'+withoutBase(url)); } catch { errors.push(`${page.route}: missing ${url}`); } }
  if (page.route === '/faq' && $('main details.migration-faq').length !== 16) errors.push('Expected 16 functional FAQ disclosures');
}
// Check every generated HTML page, not only the legacy content routes, and resolve
// CSS URLs relative to their stylesheet as a browser would under a project prefix.
async function checkUrl(value, from, label) {
  if (!value || value.startsWith('#') || /^(data:|mailto:|tel:|javascript:)/i.test(value)) return;
  const url = new URL(value, new URL(withBase(from), site));
  if (url.origin !== new URL(site).origin) return;
  if (basePath !== '/' && !url.pathname.startsWith(basePath)) { errors.push(`${label}: escapes deployment base: ${value}`); return; }
  const local = withoutBase(decodeURIComponent(url.pathname));
  const candidates = ['dist'+local, 'dist'+local+'/index.html'];
  if (local === '/') candidates.push('dist/index.html');
  if (local === '/404') candidates.push('dist/404.html');
  for (const file of candidates) { try { await access(file); return; } catch {} }
  errors.push(`${label}: unresolved ${value}`);
}
const output = await readdir('dist', {recursive:true});
let urlReferences = 0;
for (const file of output.filter(f=>f.endsWith('.html'))) {
  const html = await readFile(path.join('dist',file),'utf8');
  const $ = load(html);
  if (!isPageTitle($('title').text())) errors.push(`${file}: expected a one- or two-word title with the site name`);
  const from = '/'+file.replaceAll('\\','/');
  for (const el of $('[href],[src],[poster],[action],[srcset]').toArray()) {
    for (const attr of ['href','src','poster','action']) {
      const value = $(el).attr(attr);
      if (value) { urlReferences++; await checkUrl(value,from,file); }
    }
    const candidates = $(el).attr('srcset');
    if (candidates && !candidates.includes('data:')) for (const candidate of candidates.split(/,\s*/)) await checkUrl(candidate.split(/\s+/)[0],from,file);
  }
  for (const el of $('[style]').toArray()) for (const match of $(el).attr('style').matchAll(/url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)/g)) await checkUrl(match[1]||match[2]||match[3],from,file);
  const canonical = $('link[rel=canonical]').attr('href');
  if (canonical && !canonical.startsWith(new URL(basePath, site).href)) errors.push(`${file}: incorrect canonical ${canonical}`);
}
const cssFiles = new Set([...output.filter(f=>f.endsWith('.css')), ...m.assets.filter(a=>a.type?.includes('text/css')).map(a=>a.local.slice(1))]);
for (const file of cssFiles) {
  const css = await readFile(path.join('dist',file),'utf8');
  for (const match of css.matchAll(/url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)/g)) await checkUrl((match[1]||match[2]||match[3]).trim(),'/'+file.replaceAll('\\','/'),file);
}
const cms = parseYaml(await readFile('dist/admin/config.yml','utf8'));
for (const [key,expected] of Object.entries({site_url:new URL(basePath,site).href, display_url:new URL(basePath,site).href, public_folder:withBase('/uploads')})) {
  if (cms[key] !== expected) errors.push('CMS incorrect '+key);
}
if (cms.backend.repo !== website.repository) errors.push('CMS incorrect repository');
for (const group of ['core','robots','outreach']) {
  if (!cms.collections.some(collection => collection.folder === `src/content/pages/${group}` &&
      collection.fields.some(field => field.name === 'sections'))) errors.push(`CMS missing page sections: ${group}`);
}
const sitemap = load(await readFile('dist/sitemap.xml','utf8'), {xmlMode:true});
const sitemapPaths = new Set(sitemap('loc').map((_,el)=>{
  const url = sitemap(el).text();
  if (!url.startsWith(new URL(basePath,site).href)) errors.push('Sitemap URL outside deployment');
  return withoutBase(new URL(url).pathname);
}).get());
for (const [legacy, route] of aliases) {
  if (sitemapPaths.has(legacy) || !sitemapPaths.has(route)) errors.push(`Sitemap must use the canonical URL: ${route}`);
}
await access('dist/pagefind/pagefind.js');
await access('dist/admin/index.html');
await access('dist/sitemap.xml');
if (overviewAwardPills !== renderedAwards) errors.push('Robot cards must show every award from the robot pages');
if (!hidden.size) {
  const original = load(pageBody(competitionHistory));
  const archivedRecords = original('section.award-block > .row')
    .filter((_, el) => original(el).children().length || original(el).text().trim()).length;
  if (renderedCompetitionRecords !== archivedRecords) errors.push('Robot pages must preserve every archived event and award');
}
const report = { site, basePath, pages:pages.length, checkedInternalLinks:links, checkedAssetReferences:media, checkedUrlReferences:urlReferences, errors:[...new Set(errors)] };
await writeFile('docs/verification.json',JSON.stringify(report,null,2));
console.log(report);
if (errors.length) process.exitCode=1;
