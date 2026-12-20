import catalog from '../data/robots.json';

type Block = { text: string } | { heading: string } | { items: string[]; ordered?: boolean };
type Subsystem = { title: string; position?: 'left' | 'right' | 'center'; image?: string; imageAlt?: string; blocks: Block[] };
export type Robot = {
  name: string; year: number; game: string; route: string; summary: string; image: string; hidden?: boolean;
  showcase?: {
    hero?: string; heroAlt?: string; seasonNote?: string; animation?: string; animationAlpha?: string;
    layout?: "full-bleed";
    sceneMotion?: "crossfade";
    subsystems?: Subsystem[]; metrics?: { value: string; label: string; prefix?: string }[];
    sources?: { label: string; url: string }[];
    endingImage?: string; videoUrl?: string; videoLabel?: string;
  };
};

export const robots: Robot[] = (catalog as Robot[]).toSorted((a, b) => b.year - a.year);
export const publicRobots = robots.filter(robot => !robot.hidden);
export const robotTitle = (robot: Robot) => `${robot.name}: Our ${robot.year} ${robot.game} Robot | Highlander Robotics`;
