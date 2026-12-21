import { parse } from 'yaml';
import website from '../../config/website.json';

const content = import.meta.glob('../content/pages/**/*.yml', { eager: true, query: '?raw', import: 'default' });
export const pageTitles = Object.fromEntries(Object.values(content).map(source => {
  const page = parse(source as string);
  return [page.route, page.title];
}));
pageTitles['/search'] = `Find Robots, People & Projects | ${website.name}`;
export const linkTitle = (href: string) => href?.startsWith('/') && !href.startsWith('//')
  ? pageTitles[href.split(/[?#]/)[0].replace(/\/$/, '') || '/']
  : undefined;
