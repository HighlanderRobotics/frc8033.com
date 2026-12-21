export const robotOverview = '/robots/overview';
const legacyFragments = new Map([
  ['/competitions-and-awards', '#competitions'],
  ['/mentors', '#mentors'],
  ['/our-members', '#student-executives'],
]);
export const legacyFragment = (route) => legacyFragments.get(route) ?? '';
export const hiddenRobotRoutes = robots => new Set(robots.filter(robot => robot.hidden).map(robot => robot.route));

export function robotAliases(robots) {
  const aliases = new Map();
  for (const robot of robots) {
    const destination = robot.hidden ? robotOverview : robot.route;
    if (robot.legacyRoute) aliases.set(robot.legacyRoute, destination);
    if (robot.hidden) aliases.set(robot.route, destination);
  }
  return aliases;
}

export function siteAliases(robots, legacyRoutes) {
  const aliases = robotAliases(robots);
  for (const [oldRoute, route] of Object.entries(legacyRoutes)) {
    // Hidden robots resolve directly to the catalog, not through another redirect.
    aliases.set(oldRoute, aliases.get(route) ?? route);
  }
  return aliases;
}
