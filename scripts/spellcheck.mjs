import { load } from 'cheerio';
import { spellCheckDocument } from 'cspell-lib';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { site, basePath } from '../config/site.mjs';
import { createPaths } from '../src/lib/paths.mjs';

const { root } = createPaths(basePath);
const configPath = new URL('../config/spelling.json', import.meta.url);
const excluded = 'script, style, noscript, template, code, pre, [hidden], [aria-hidden="true"], [style*="display:none"], [style*="display: none"]';
const blocks = 'address, article, aside, blockquote, br, dd, div, dl, dt, figcaption, figure, footer, form, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, section, summary, table, td, th, tr, ul';

// Use the same canonical public-route inventory that the build verifier checks.
export function publicPages(xml, origin, base) {
  const $ = load(xml, { xmlMode: true });
  const { root, withoutBase } = createPaths(base);
  const pages = new Map();
  for (const location of $('url > loc').toArray()) {
    const url = new URL($(location).text());
    if (url.origin !== new URL(origin).origin || !url.pathname.startsWith(root) || url.search || url.hash) {
      throw new Error('Unexpected sitemap URL: ' + url.href);
    }
    const route = withoutBase(url.pathname);
    if (!route.startsWith('/') || route.split('/').some(segment => segment === '..' || segment === '.') || route.includes('%') || route.includes('\\')) {
      throw new Error('Invalid sitemap route: ' + route);
    }
    pages.set(route, route === '/' ? 'index.html' : route.slice(1) + '/index.html');
  }
  if (!pages.has('/')) throw new Error('Sitemap is missing the homepage');
  // The friendly error page also contains user-facing copy, but not a sitemap entry.
  pages.set('/404', '404.html');
  return pages;
}

// Preserve spaces between block-level elements without splitting inline emphasis
// or concatenating adjoining titles. Keep meaningful text and accessible labels.
export function extractCopy(html, includeChrome = false) {
  const $ = load(html);
  const sections = [];
  const add = (label, text) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean) sections.push({ label, text: clean });
  };
  add('title', $('title').text());
  add('description', $('meta[name="description"]').attr('content') || '');
  const extract = (label, selector) => {
    const part = $(selector).clone();
    part.find(excluded).remove();
    // Text and alternative labels are separate checks, not raw HTML.
    part.find('[alt], [aria-label], [placeholder], [title]').each((_, el) => {
      for (const attr of ['alt', 'aria-label', 'placeholder', 'title']) {
        add(label + ' ' + attr, $(el).attr(attr) || '');
      }
    });
    part.find(blocks).each((_, el) => { $(el).prepend(' '); $(el).append(' '); });
    add(label, part.text());
  };
  extract('main', 'main');
  if (includeChrome) extract('navigation/footer', 'header, footer, a.skip-link');
  return sections;
}

export async function checkCopy(sections, words = []) {
  const text = sections.map(section => section.text).join('\n');
  if (!text) return [];
  if (/\b(?:spell-?checker|c?spell)::?|\bLocalWords:?/i.test(text)) {
    throw new Error("Spellchecker directives are not allowed in published copy");
  }
  // A synthetic plain-text document avoids reading arbitrary source or vendor files.
  // Disable in-document directives so CMS content cannot suppress checks.
  const result = await spellCheckDocument(
    { uri: 'file:///website-copy.txt', languageId: 'plaintext', locale: 'en-US', text },
    { generateSuggestions: false, noConfigSearch: true },
    { language: 'en-US', words, ignoreRegExpList: ['Urls', 'Email'], maxNumberOfProblems: 10000,
      maxDuplicateProblems: 10000, enabled: true, enableFiletypes: ['plaintext'],
      ignorePaths: [], loadDefaultConfiguration: true, allowCompoundWords: false,
      noConfigSearch: true }
  );
  if (!result.checked || result.errors?.length || result.configErrors?.length || result.dictionaryErrors?.size) {
    throw new Error('Spellchecker did not complete successfully: ' + (result.errors || []).map(error => error.message).join('; '));
  }
  return result.issues.map(issue => {
    const line = text.slice(0, issue.offset).split('\n').length - 1;
    return { label: sections[line]?.label || 'copy', word: issue.text };
  });
}

export async function runSpellcheck({ dist = 'dist' } = {}) {
  const configuration = JSON.parse(await readFile(configPath, 'utf8'));
  const pages = publicPages(await readFile(path.join(dist, 'sitemap.xml'), 'utf8'), site, root);
  const findings = [];
  for (const [route, file] of pages) {
    const html = await readFile(path.join(dist, file), 'utf8');
    const sections = extractCopy(html, route === '/');
    if (!sections.some(section => section.label === 'main')) throw new Error('No reader-visible copy for ' + route);
    const issues = await checkCopy(sections, configuration.words);
    findings.push(...issues.map(issue => ({ route, ...issue })));
  }
  const groups = new Map();
  for (const { route, label, word } of findings) {
    const key = JSON.stringify([route, label, word]);
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  for (const [key, count] of groups) {
    const [route, label, word] = JSON.parse(key);
    console.log(`${route} [${label}] ${JSON.stringify(word)} (${count})`);
  }
  console.log(`Spelling: ${pages.size} published/utility pages, ${findings.length} findings.`);
  return { findings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const report = process.argv.includes('--report');
  const result = await runSpellcheck();
  if (!report && result.findings.length) process.exitCode = 1;
}
