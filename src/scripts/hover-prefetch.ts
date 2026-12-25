// Warm a likely next document after deliberate hover or keyboard focus, without
// prerendering or loading its images, model, embeds, or third-party scripts.
import { prefetch } from 'astro:prefetch';

const dwellMs = 100;
const allowedPaths = new Set<string>(JSON.parse(document.body.dataset.prefetchRoutes ?? '[]'));
let pending: HTMLAnchorElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function eligible(target: EventTarget | null): HTMLAnchorElement | undefined {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  if (link.hasAttribute('data-no-prefetch')) return;
  let url: URL;
  try { url = new URL(link.href, location.href); } catch { return; }
  if (url.origin !== location.origin || url.search || url.hash || url.pathname === location.pathname) return;
  if (!allowedPaths.has(url.pathname)) return;
  return link;
}
function clear() {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  pending = undefined;
}
function schedule(link: HTMLAnchorElement | undefined) {
  if (link === pending) return;
  clear();
  if (!link) return;
  pending = link;
  timer = setTimeout(() => {
    // Astro handles low priority, duplicate URLs, offline and Save-Data/2G.
    if (link.isConnected && eligible(link)) prefetch(link.href);
    clear();
  }, dwellMs);
}

// Event delegation includes dynamically generated Pagefind result links.
document.addEventListener('pointerover', event => {
  if (event.pointerType === 'mouse' || event.pointerType === 'pen') schedule(eligible(event.target));
}, { passive: true });
document.addEventListener('pointerout', event => {
  if (pending && eligible(event.target) === pending && eligible(event.relatedTarget) !== pending) clear();
}, { passive: true });
document.addEventListener('focusin', event => schedule(eligible(event.target)), { passive: true });
document.addEventListener('focusout', event => {
  if (pending && eligible(event.target) === pending && eligible(event.relatedTarget) !== pending) clear();
}, { passive: true });
window.addEventListener('pagehide', clear, { passive: true });
