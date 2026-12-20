import { publicRobots, robotTitle } from './robot-catalog';
const content = import.meta.glob('../content/pages/*.json', { eager: true, import: 'default' });
export const pageTitles = Object.fromEntries(Object.values(content).map((page: any) => [page.route, page.title]));
for (const robot of publicRobots) if (robot.showcase) pageTitles[robot.route] = robotTitle(robot);
pageTitles['/search'] = 'Find Robots, People & Projects | Highlander Robotics';
export const linkTitle = (href: string) => href?.startsWith('/') && !href.startsWith('//')
  ? pageTitles[href.split(/[?#]/)[0].replace(/\/$/, '') || '/']
  : undefined;
