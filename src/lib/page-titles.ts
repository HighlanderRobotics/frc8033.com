import routes from '../../config/page-titles.json';
import { formatPageTitle } from './title-format.mjs';

export const pageTitles = Object.fromEntries(Object.entries(routes).map(([route, label]) => [route, formatPageTitle(label)]));
pageTitles['/search'] = formatPageTitle('Search');
export const linkTitle = (href: string) => href?.startsWith('/') && !href.startsWith('//')
  ? pageTitles[href.split(/[?#]/)[0].replace(/\/$/, '') || '/']
  : undefined;
