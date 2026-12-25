import { getCollection } from 'astro:content';
import { site } from '../../config/site.mjs';
import { withBase } from '../lib/urls';
import robots from '../data/robots.json';
import legacyRoutes from '../data/legacy-routes.json';
import { hiddenRobotRoutes, siteAliases } from '../lib/robot-publication.mjs';
export async function GET() {
  const hidden = hiddenRobotRoutes(robots);
  const aliases = siteAliases(robots, legacyRoutes);
  const paths = [...(await getCollection('pages', ({data}) => !hidden.has(data.route) && !aliases.has(data.route))).map(p => p.data.route), '/search'];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p => `<url><loc>${new URL(withBase(p === '/' ? '/' : p + '/'), site).href}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
}
