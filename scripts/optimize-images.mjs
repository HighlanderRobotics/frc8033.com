// Optimize the published site, leaving the CMS, archive and original asset URLs intact.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import sharp from 'sharp';
import { basePath, site } from '../config/site.mjs';
import { efficientCandidates, equivalentGeometry, posixPath } from './image-candidates.mjs';

const output = path.resolve('dist');
const variantsDir = 'assets/optimized';
const widths = [240, 480, 800, 1280, 1920, 2560];
const variants = new Map();
const metadata = new Map();
const thumbnails = new Map();
const assetUrl = name => name.split('/').map(encodeURIComponent).join('/');

function localRaster(value, from) {
  if (!value) return;
  const url = new URL(value, new URL(basePath + from, site));
  if (url.origin !== new URL(site).origin || !url.pathname.startsWith(basePath)) return;
  const name = decodeURIComponent(url.pathname.slice(basePath.length));
  if (!/^(assets|uploads)\/[^?#]+\.(jpe?g|png|webp)$/i.test(name)) return;
  const file = path.resolve(output, name);
  if (!file.startsWith(output + path.sep)) return;
  return { name, file };
}

async function imageInfo(source) {
  if (!metadata.has(source.file)) {
    metadata.set(source.file, (async () => {
      const [info, file] = await Promise.all([sharp(source.file).metadata(), stat(source.file)]);
      const [width, height] = [5, 6, 7, 8].includes(info.orientation)
        ? [info.height, info.width] : [info.width, info.height];
      return { width, height, bytes: file.size, format: info.format, animated: (info.pages ?? 1) > 1 };
    })());
  }
  return metadata.get(source.file);
}

async function optimized(source, width) {
  const key = source.file + ':' + width;
  if (!variants.has(key)) {
    variants.set(key, (async () => {
      const info = await imageInfo(source);
      const original = await readFile(source.file);
      // Content hash keeps resized URLs cache-safe when a CMS image is replaced.
      // Lossless graphics and small raster marks stay crisp. Photos retain
      // the previously measured quality setting.
      const options = info.format === 'png' && (info.width <= 800 || info.height <= 300)
        ? { lossless: true, effort: 2 }
        : { quality: 86, alphaQuality: 100, effort: 4 };
      const hash = createHash('sha256').update(original).update('webp-v2:' + width + ':' + JSON.stringify(options)).digest('hex').slice(0, 24);
      const data = await sharp(original).autoOrient()
        .resize({ width, withoutEnlargement: true })
        .webp(options).toBuffer();
      if (data.length >= info.bytes) return null;
      const name = variantsDir + '/' + hash + '-' + width + '.webp';
      await writeFile(path.join(output, name), data);
      return { name, bytes: data.length, width };
    })());
  }
  return variants.get(key);
}

// Imported srcsets occasionally contain rotated or cropped derivatives.
// Check decoded, auto-oriented geometry and a small RGBA image before reuse.
function thumbnail(file) {
  if (!thumbnails.has(file)) thumbnails.set(file, sharp(file).autoOrient()
    .resize(32, 32, { fit: 'fill' }).ensureAlpha().raw().toBuffer());
  return thumbnails.get(file);
}

async function existingCandidates(srcset, source, original, from) {
  const results = [];
  for (const entry of (srcset ?? '').split(',')) {
    const match = entry.trim().match(/^(\S+)\s+(\d+)w$/);
    if (!match) continue;
    const candidate = localRaster(match[1], from);
    if (!candidate || candidate.file === source.file) continue;
    try {
      const info = await imageInfo(candidate);
      if (info.width !== Number(match[2]) || !equivalentGeometry(original, info)) continue;
      const [a, b] = await Promise.all([thumbnail(source.file), thumbnail(candidate.file)]);
      if (a.length !== b.length || a.reduce((sum, n, index) => sum + Math.abs(n - b[index]), 0) / a.length > 12) continue;
      results.push({ name: assetUrl(candidate.name), width: info.width, bytes: info.bytes });
    } catch {
      // Missing or invalid legacy variants are replaced by generated candidates.
    }
  }
  return results;
}

function imageSizes(image) {
  if (image.attr('sizes')) return image.attr('sizes');
  if (image.hasClass('robot-finale-photo')) return '100vw';
  if (image.closest('.robot-summary').length) return '(max-width: 767px) calc(100vw - 48px), (max-width: 1168px) 45vw, 534px';
  if (image.closest('.outreach-card').length) return '(max-width: 767px) calc(100vw - 48px), (max-width: 1168px) 46vw, 546px';
  if (image.closest('.award-block').length) return '(max-width: 767px) calc(100vw - 84px), 300px';
  return (Number(image.attr('width')) ? '(max-width: 767px) 90vw, ' + image.attr('width') + 'px' : '(max-width: 1168px) 100vw, 1120px');
}

async function optimizeCss(css, file) {
  const urls = [...new Set([...css.matchAll(/url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)/g)].map(match => match[0]))];
  for (const token of urls) {
    const raw = token.slice(4, -1).trim().replace(/^['"]|['"]$/g, '');
    const source = localRaster(raw, file);
    if (!source) continue;
    const info = await imageInfo(source);
    if (info.animated || !info.width) continue;
    const result = await optimized(source, Math.min(info.width, 2560));
    if (!result) continue;
    css = css.replaceAll(token, 'url("' + basePath + result.name + '")');
    backgroundImages++;
  }
  return css;
}

await mkdir(path.join(output, variantsDir), { recursive: true });
const files = (await readdir(output, { recursive: true })).map(posixPath);
let backgroundImages = 0;
// Preserve original stylesheet URLs for old links. Fingerprint every updated
// stylesheet so browsers cannot keep stale image references after a release.
const stylesheetUrls = new Map();
for (const file of files.filter(file => /^(assets|_astro)\/.*\.css$/.test(file))) {
  const original = await readFile(path.join(output, file), 'utf8');
  const css = await optimizeCss(original, file);
  if (css === original) continue;
  const hash = createHash('sha256').update(css).digest('hex').slice(0, 16);
  const name = file.replace(/\.css$/, '.' + hash + '.css');
  await writeFile(path.join(output, name), css);
  stylesheetUrls.set(basePath + file, basePath + name);
}
let responsiveImages = 0;
let dimensions = 0;

for (const file of files.filter(file => file.endsWith('.html'))) {
  const filename = path.join(output, file);
  const $ = load(await readFile(filename, 'utf8'));
  if (!$('main[data-page]').length) continue;
  // Generate from the original, preserving only validated existing derivatives.
  for (const el of $('header img, main img, footer img').toArray()) {
    const img = $(el);
    const source = localRaster(img.attr('src'), file);
    if (!source || img.closest('picture').length) continue;
    const info = await imageInfo(source);
    if (!info.width || !info.height || info.animated) continue;
    const sizes = imageSizes(img); // Before adding intrinsic dimensions.
    const previous = await existingCandidates(img.attr('srcset'), source, info, file);
    if (!img.attr('height') && (!img.attr('width') || /^\d+$/.test(img.attr('width')))) {
      const width = Number(img.attr('width')) || info.width;
      img.attr('width', String(width)).attr('height', String(Math.round(width * info.height / info.width)));
      img.attr('data-intrinsic-size', '');
      dimensions++;
    }
    if (!img.attr('decoding')) img.attr('decoding', 'async');
    const candidates = [...new Set(widths.map(width => Math.min(width, info.width)))];
    const generated = (await Promise.all(candidates.map(width => optimized(source, width)))).filter(Boolean);
    const results = efficientCandidates([...generated, ...previous, { name: assetUrl(source.name), width: info.width, bytes: info.bytes }]);
    if (!results.length) continue;
    img.attr('sizes', sizes);
    // Keep src unchanged for legacy URLs and browsers that do not use srcset.
    img.attr('srcset', results.map(result => basePath + result.name + ' ' + result.width + 'w').join(', '));
    responsiveImages++;
  }
  // The first card is visible without scrolling; keep later cards lazy.
  const firstCard = $('main :is(.robot-summary,.outreach-card) img').first();
  if (firstCard.length) firstCard.attr('loading', 'eager').attr('fetchpriority', 'high');
  for (const el of $('link[rel=stylesheet][href]').toArray()) {
    const link = $(el);
    const replacement = stylesheetUrls.get(link.attr('href'));
    if (replacement) link.attr('href', replacement);
  }
  for (const el of $('[style]').toArray()) {
    const node = $(el);
    if (node.attr('style').includes('url(')) node.attr('style', await optimizeCss(node.attr('style'), file));
  }
  await writeFile(filename, $.html());
}

console.log(`Images: ${responsiveImages} responsive, ${dimensions} intrinsic sizes, ${backgroundImages} smaller CSS backgrounds.`);
