import { load } from 'cheerio';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stringify } from 'yaml';
import { readableMarkup, writePage } from './page-records.mjs';
const root = 'archive/2026-11-05';
// An archive is historical evidence, not a source of truth for current copy.
const output = 'archive/import-preview';
await mkdir(output, { recursive: true });
const robots = JSON.parse(await readFile('src/data/robots.json', 'utf8'));
const legacyRoutes = JSON.parse(await readFile('src/data/legacy-routes.json', 'utf8'));
const canonicalRoutes = new Map([...Object.entries(legacyRoutes), ...robots.map(robot => [robot.legacyRoute, robot.route])]);
const manifest = JSON.parse(await readFile(`${root}/manifest.json`, 'utf8'));
const mapping = new Map(manifest.assets.filter(a => a.status === 200).map(a => [a.url, a.local]));
function rewrite(value) {
  for (const [url, local] of [...mapping].sort((a,b) => b[0].length-a[0].length)) value = value.replaceAll(url, local);
  return value;
}
for (const page of manifest.pages) {
  const isCompetitionHistory = page.route === '/competitions-and-awards';
  const separateRosterSource = ['/mentors','/our-members'].includes(page.route);
  const route = isCompetitionHistory || separateRosterSource ? page.route : (canonicalRoutes.get(page.route) ?? page.route);
  const $ = load(rewrite(await readFile(`${root}/pages/${page.filename}`, 'utf8')));
  $('script').remove();
  $('[data-w-id]').removeAttr('data-w-id');
  $('a[href]').each((_, el) => {
    let href = $(el).attr('href') ?? '';
    if (/^https?:\/\/(www\.)?frc8033\.com(?=[:/?#]|$)/i.test(href)) {
      const url = new URL(href);
      href = url.pathname + url.search + url.hash;
      $(el).attr('href', href).removeAttr('target');
    }
    const [pathname, suffix = ''] = href.match(/^([^?#]*)([?#].*)?$/)?.slice(1) ?? [];
    const next = canonicalRoutes.get(pathname?.replace(/\/$/, ''));
    if (next) $(el).attr('href', next + suffix);
    if ($(el).attr('target') === '_blank') $(el).attr('rel', 'noopener noreferrer');
  });
  // Replace the platform-dependent FAQ widget with native disclosures.
  $('.question-dropdown').each((_, el) => {
    const item = $(el);
    const summary = item.children('.w-dropdown-toggle').html();
    const answer = item.children('.w-dropdown-list');
    answer.find('a[href="#"]').each((_, a) => { const p = $('<p></p>').attr('class', $(a).attr('class')).html($(a).html()); $(a).replaceWith(p); });
    item.replaceWith(`<details class="question-dropdown migration-faq"><summary class="dropdown-toggle-7">${summary}</summary><div class="w-dropdown-list">${answer.html()}</div></details>`);
  });
  if (page.route === '/') {
    $('.section-6').remove();
    $('.section-7 .heading-4').text('Applications have closed');
    $('.section-7 .text-block-3').empty().attr('data-site-value', 'applicationOpening');
    $('.section-7 a').filter((_, el) => $(el).text().trim() === 'Register').remove();
  }
  // Missing decorative Webflow placeholders are not meaningful content.
  $('img[src*="placeholder.svg"]').remove();
  const header = $('body > header').first().toString();
  const footer = $('body > .footer-dark').first().toString();
  if (page.route === '/') await writeFile(`${output}/chrome.yml`, stringify({ header: readableMarkup(header), footer: readableMarkup(footer), css: page.css }, { lineWidth: 0 }));
  $('body > header, body > .footer-dark').remove();
  // Retain the actual headline as an accessible first-level heading.
  $('.heading.h1').each((_, el) => $(el).replaceWith(`<h1 class="${$(el).attr('class')}">${$(el).html()}</h1>`));
  let body = $('body').html();
  if (route === '/robots/2024') body = body.replace('2024 &nbsp;Crescendo Robot', '2024 Crescendo Robot').replace(/Banshee lead us to a finalist at SFR[^.]*\./, 'With Banshee, we reached the finals at the San Francisco Regional and the Milstein Division finals at the World Championship in Houston.');
  await writePage({ route, title: route === '/competitions-and-awards' ? 'Competitions and Awards' : page.title, description: page.description, bodyClass: page.bodyClass, body }, `${output}/pages`);
}
console.log(`Imported ${manifest.pages.length} pages from the preserved archive into ${output}.`);
