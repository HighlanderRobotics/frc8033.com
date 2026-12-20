export const robotOverview = '/robots/overview';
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
