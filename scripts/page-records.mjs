import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { load } from 'cheerio';
import { parse, stringify } from 'yaml';

export const pagesDirectory = 'src/content/pages';

const blockTags = new Set('address article aside blockquote details div dl dt dd figure figcaption footer h1 h2 h3 h4 h5 h6 header hr main nav ol p section table ul li'.split(' '));

/** Add indentation only between block children. Preserve all whitespace
 * inside prose, inline controls, and legacy mixed-media blocks. */
export function readableMarkup(html) {
  const $ = load(html, null, false);
  function format(node, depth) {
    const markup = $.html(node);
    const children = (node.children || []).filter(child => child.type !== 'text' || child.data.trim());
    if (!children.length || !children.every(child => blockTags.has(child.tagName))) return markup;
    const opening = markup.match(/^<(?:[^"'>]|"[^"]*"|'[^']*')+>/u)?.[0];
    const closing = markup.match(/<\/[^>]+>$/u)?.[0];
    if (!opening || !closing) return markup;
    const indent = '  '.repeat(depth);
    return opening + '\n' + children.map(child => indent + '  ' + format(child, depth + 1)).join('\n') + '\n' + indent + closing;
  }
  return $.root().contents().toArray().map(node => format(node, 0)).join('');
}

export function pageSections(html) {
  const $ = load(html, null, false);
  return $.root().contents().toArray()
    .filter(node => node.type !== 'text' || node.data.trim())
    .map((node, index) => {
      const heading = $(node).is('h1,h2,h3,h4') ? $(node) : $(node).find('h1,h2,h3,h4').first();
      const label = heading.text().trim().replace(/\s+/g, ' ') || $(node).attr('aria-label') || `Section ${index + 1}`;
      return { label, html: readableMarkup($.html(node)) };
    });
}

export function pageFile(route, directory = pagesDirectory) {
  const segments = route.split('/').filter(Boolean);
  return join(directory, ...(segments.length > 1 ? segments : ['core', segments[0] || 'home'])) + '.yml';
}

export async function writePage({ body, ...metadata }, directory = pagesDirectory) {
  const file = pageFile(metadata.route, directory);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, stringify({ ...metadata, sections: pageSections(body) }, { lineWidth: 0 }));
}

export async function readPages(directory = pagesDirectory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return Promise.all(entries.filter(entry => entry.isFile() && entry.name.endsWith('.yml'))
    .map(async entry => parse(await readFile(join(entry.parentPath, entry.name), 'utf8'))));
}
