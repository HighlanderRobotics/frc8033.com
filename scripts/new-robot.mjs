import { mkdir, readFile, writeFile } from 'node:fs/promises';

const [year, name, game] = process.argv.slice(2);
if (!/^20\d{2}$/.test(year ?? '') || !name?.trim() || !game?.trim()) {
  console.error('Usage: npm run robot:new -- YYYY "Robot name" "Game name"');
  process.exit(1);
}
const catalog = new URL('../src/data/robots.json', import.meta.url);
const robots = JSON.parse(await readFile(catalog, 'utf8'));
if (robots.some(robot => robot.year === Number(year))) {
  console.error(`Robot season ${year} already exists. Edit its catalog entry instead.`);
  process.exit(1);
}
const assets = `/assets/robots/${year}`;
const robot = {
  name: name.trim(), year: Number(year), game: game.trim(), route: `/robots/${year}`,
  hidden: true, summary: '', image: `${assets}/card.webp`,
  showcase: {
    hero: `${assets}/hero.webp`,
    subsystems: [{ title: 'Drivetrain', position: 'left', blocks: [{ text: '' }] }],
    metrics: []
  }
};
await mkdir(new URL(`../public${assets}/`, import.meta.url), { recursive: true });
robots.push(robot);
robots.sort((a, b) => b.year - a.year);
await writeFile(catalog, JSON.stringify(robots, null, 2) + '\n');
console.log(`Created hidden season ${year}. Fill the catalog entry and add photos in public${assets}/. See docs/robot-seasons.md.`);
