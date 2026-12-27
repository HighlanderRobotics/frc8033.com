import type { load } from 'cheerio';

// Imported CMS HTML is presentation content, not executable application code.
// Keep this list aligned with the documented editor format; do not allow
// script, SVG/MathML, form controls, custom elements, or arbitrary data hooks.
const elements = new Set('a abbr address article b blockquote br caption cite code col colgroup dd del details div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i iframe img ins kbd li main mark nav ol p picture pre q s samp section small source span strong sub summary sup table tbody td tfoot th thead time tr u ul var'.split(' '));
// These active, foreign-namespace or form/control elements are deliberately
// discarded with their payload. Other unsupported elements fail the build so
// ordinary editorial text or images cannot silently disappear.
const discardSubtrees = new Set('applet base button embed form frame frameset input link math meta noscript object optgroup option script select style svg template textarea'.split(' '));
const attributes = new Set('alt allow allowfullscreen aria-current aria-describedby aria-hidden aria-label aria-labelledby class colspan datetime decoding height href id loading referrerpolicy rel role rowspan sizes src srcset style target title width frameborder fetchpriority'.split(' '));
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

function canonicalEmbed(value: string): string | undefined {
  if (unsafeCharacters.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !['www.youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname)
      || !/^\/embed\/[\w-]+$/.test(url.pathname)) return undefined;
    url.hostname = 'www.youtube-nocookie.com';
    return url.href;
  } catch { return undefined; }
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

export function sanitizeCmsMarkup($: ReturnType<typeof load>, context = 'CMS markup'): void {
  // Walk only attached descendants, top-down. Discarded active/foreign
  // subtrees are never reinterpreted or processed as ordinary HTML.
  const pending = $.root().children().toArray().reverse();
  while (pending.length) {
    const el = pending.pop()!;
    const node = $(el);
    const tag = el.tagName.toLowerCase();
    // Full-document parsing inserts structural wrappers; keep them without
    // accepting attributes from editable content.
    if (['html', 'head', 'body'].includes(tag)) {
      for (const name of Object.keys(el.attribs ?? {})) node.removeAttr(name);
      pending.push(...node.children().toArray().reverse());
      continue;
    }
    if (discardSubtrees.has(tag)) { node.remove(); continue; }
    if (!elements.has(tag)) {
      throw new Error(`Unsupported CMS element <${tag}> in ${context}; use supported semantic HTML instead.`);
    }
    for (const [name, value] of Object.entries(el.attribs ?? {})) {
      if (!attributes.has(name) && !layoutData.has(name)) { node.removeAttr(name); continue; }
      if (name === 'target' && !['_blank', '_self'].includes(value)) node.removeAttr(name);
      if (name === 'href' && (tag !== 'a' || !safeHref(value))) node.removeAttr(name);
      if (name === 'datetime' && tag !== 'time') node.removeAttr(name);
      if (name === 'src') {
        if (tag === 'iframe') {
          const canonical = canonicalEmbed(value);
          canonical ? node.attr('src', canonical) : node.removeAttr(name);
        } else if (!['img', 'source'].includes(tag) || !localAsset(value)) node.removeAttr(name);
      }
      if (name === 'srcset') {
        const safe = ['img', 'source'].includes(tag) ? safeSrcset(value) : '';
        safe ? node.attr(name, safe) : node.removeAttr(name);
      }
      if (name === 'style') {
        const safe = safeLayoutStyle(value);
        safe ? node.attr(name, safe) : node.removeAttr(name);
      }
    }
    if (tag === 'iframe') {
      if (!node.attr('src')) { node.remove(); continue; }
      // Keep the CSP, trusted video host and iframe permissions aligned in
      // page bodies, navigation and shared footers.
      node.attr('referrerpolicy', 'strict-origin-when-cross-origin')
        .attr('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share')
        .attr('loading', 'lazy');
    }
    if (tag === 'a' && node.attr('target') === '_blank') node.attr('rel', 'noopener noreferrer');
    pending.push(...node.children().toArray().reverse());
  }
}
