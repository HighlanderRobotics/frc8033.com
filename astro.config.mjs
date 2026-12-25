import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { site, basePath } from './config/site.mjs';
export default defineConfig({
  site,
  base: basePath,
  // Accept original Webflow bookmarks and directory URLs during local preview.
  // GitHub Pages serves the directory index and adds the slash in production.
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  output: 'static',
  // Opt-in programmatic prefetch; never prefetch every visible link.
  prefetch: true,
  devToolbar: { enabled: false },
  // Local dev/preview only; static hosting retains its own cache policy.
  server: { headers: { 'Cache-Control': 'no-store, max-age=0', Pragma: 'no-cache', Expires: '0' } },
  vite: { plugins: [tailwindcss()] },
});
