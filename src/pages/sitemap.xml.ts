import { getCollection } from 'astro:content';
import { site } from '../../config/site.mjs';
import { withBase } from '../lib/urls';
import { robots, publicRobots } from '../lib/robot-catalog';
import { hiddenRobotRoutes } from '../lib/robot-publication.mjs';
export async function GET() {
  const hidden = hiddenRobotRoutes(robots);
  const paths = new Set([...(await getCollection('pages', ({data}) => !hidden.has(data.route))).map(p => p.data.route), ...publicRobots.map(robot => robot.route), '/search']);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...paths].map(p => `<url><loc>${new URL(withBase(p === '/' ? '/' : p + '/'), site).href}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
}
