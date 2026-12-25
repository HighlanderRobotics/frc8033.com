import type { load } from 'cheerio';

// Imported CMS HTML is presentation content, not executable application code.
// Keep this list aligned with the documented editor format; do not allow
// script, SVG/MathML, form controls, custom elements, or arbitrary data hooks.
const elements = new Set('a article b blockquote br dd details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i iframe img li main nav ol p picture pre s section small source span strong sub summary sup table tbody td th thead tr u ul'.split(' '));
const attributes = new Set('alt allow allowfullscreen aria-current aria-describedby aria-hidden aria-label aria-labelledby class colspan decoding height href id loading referrerpolicy rel role rowspan sizes src srcset style target title width frameborder fetchpriority'.split(' '));
const layoutData = new Set('data-animation data-animation-type data-autoplay data-collapse data-default-duration data-delay data-direction data-duration data-easing data-easing2 data-hover data-is-ix2-target data-loading data-loop data-renderer'.split(' '));
const unsafeCharacters = /[\x00-\x20\x7f\\]/;
const localOrigin = new URL('https://local.invalid');

function localPath(value: string): boolean {
  if (!value.startsWith('/') || value.startsWith('//') || unsafeCharacters.test(value)) return false;
  try {
    const url = new URL(value, localOrigin);
    return url.origin === localOrigin.origin;
  } catch { return false; }
}

function localAsset(value: string): boolean {
  if (!localPath(value)) return false;
  const url = new URL(value, localOrigin);
  return /^(?:\/assets\/|\/uploads\/)/.test(url.pathname);
}

function safeHref(value: string): boolean {
  if (localPath(value) || value.startsWith('#') && !unsafeCharacters.test(value)) return true;
  if (unsafeCharacters.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'mailto:' || url.protocol === 'tel:') && !url.username && !url.password;
  } catch { return false; }
}

function safeEmbed(value: string): boolean {
  if (unsafeCharacters.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && ['www.youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname)
      && /^\/embed\/[\w-]+$/.test(url.pathname);
  } catch { return false; }
}

function safeSrcset(value: string): string {
  return value.split(',').map(candidate => candidate.trim()).filter(candidate => {
    const parts = candidate.split(/\s+/);
    return parts.length <= 2 && localAsset(parts[0] ?? '')
      && (parts.length === 1 || /^(?:\d+w|\d+(?:\.\d+)?x)$/.test(parts[1]));
  }).join(', ');
}

function safeLayoutStyle(value: string): string {
  // Legacy YouTube wrapper and frame dimensions only. No URL, CSS escapes,
  // custom properties or arbitrary CSS expressions from CMS content.
  return value.split(';').map(declaration => declaration.trim()).filter(declaration =>
    /^(?:padding-top|left|top|width|height):\s*(?:\d+(?:\.\d+)?(?:%|px)?|0)$/.test(declaration)
    || declaration === 'position:absolute' || declaration === 'pointer-events:auto'
  ).join(';');
}

export function isLocalStylesheet(value: string): boolean {
  return localAsset(value) && /^\/assets\/[A-Za-z0-9_.-]+\.css$/.test(value);
}

export function sanitizeCmsMarkup($: ReturnType<typeof load>): void {
  $('*').each((_, el) => {
    const node = $(el);
    const tag = el.tagName.toLowerCase();
    // load() without fragment mode inserts these structural wrappers; do
    // not remove wrappers if a caller provided a loaded full document.
    if (['html', 'head', 'body'].includes(tag)) return;
    if (!elements.has(tag)) { node.remove(); return; }
    for (const [name, value] of Object.entries(el.attribs ?? {})) {
      if (!attributes.has(name) && !layoutData.has(name)) { node.removeAttr(name); continue; }
      if (name === 'target' && !['_blank', '_self'].includes(value)) node.removeAttr(name);
      if (name === 'href' && (tag !== 'a' || !safeHref(value))) node.removeAttr(name);
      if (name === 'src' && !(tag === 'iframe' ? safeEmbed(value) : ['img', 'source'].includes(tag) && localAsset(value))) node.removeAttr(name);
      if (name === 'srcset') {
        const safe = ['img', 'source'].includes(tag) ? safeSrcset(value) : '';
        safe ? node.attr(name, safe) : node.removeAttr(name);
      }
      if (name === 'style') {
        const safe = safeLayoutStyle(value);
        safe ? node.attr(name, safe) : node.removeAttr(name);
      }
    }
    if (tag === 'iframe' && !node.attr('src')) node.remove();
    if (tag === 'a' && node.attr('target') === '_blank') node.attr('rel', 'noopener noreferrer');
  });
}
