import website from '../../config/website.json' with { type: 'json' };
import routeTitles from '../../config/page-titles.json' with { type: 'json' };

export const shortTitle = /^[^\s|]+(?: [^\s|]+)?$/;
const suffix = ` | ${website.name}`;

export const formatPageTitle = (title) => `${title}${suffix}`;
export const isPageTitle = (title) => title.endsWith(suffix) && shortTitle.test(title.slice(0, -suffix.length));

export function shortTitleForRoute(route) {
  const title = Object.hasOwn(routeTitles, route) ? routeTitles[route] : undefined;
  if (!title || !shortTitle.test(title)) throw new Error(`Expected a one- or two-word title for ${route} in config/page-titles.json`);
  return title;
}
