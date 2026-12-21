import { load, type CheerioAPI } from 'cheerio';
import { parse } from 'yaml';
import historySource from '../content/competitions/history.yml?raw';
import { pageBody } from './page-content.mjs';
import competitionTba from '../data/competition-tba.json';

// Event keys are verified against Team 8033’s season histories on The Blue Alliance.
const tbaBySeason: Record<string, Record<string, string>> = competitionTba;

type Entry = { title: string; date: string; image?: string };
type Season = { awards: Entry[]; competitions: Entry[] };
type Event = Entry & { awards: Entry[]; tbaCode?: string };
const months = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const seasonSuffix = /\s+(?:-\s+)?20\d{2}$/;
function eventKey(title: string) {
  const normalized = title.toLowerCase().replace(/\s*\([^()]+ division\)/g, '').trim()
    .replace('san fransisco', 'san francisco');
  if (['worlds', 'world championships', 'houston championship'].includes(normalized)) return 'world championship';
  if (normalized === 'monterey regional') return 'monterey bay regional';
  return normalized;
}

function awardResult(title: string) {
  const label = title.replace(seasonSuffix, '');
  const parts = /^(.*?)\s+-\s+(.+)$/.exec(label) ?? /^(.*? Award) for (.+)$/i.exec(label);
  if (!parts) throw new Error('Award is missing its event: ' + title);
  const [, result, event] = parts;
  const division = /\s+(\([^()]+ Division\))$/i.exec(event)?.[1];
  return { event, result: result.replace('Sustaninablity', 'Sustainability') + (division ? ' ' + division : '') };
}

function displayDate($: CheerioAPI, date: string) {
  const numeric = /^(0?[1-9]|1[0-2])\/(20\d{2})$/.exec(date);
  if (!numeric) return $('<span class="competition-date"></span>').text(date);
  const [, month, year] = numeric;
  return $('<time></time>').attr('datetime', year + '-' + month.padStart(2, '0'))
    .text(months.format(new Date(Date.UTC(Number(year), Number(month) - 1, 1))));
}

/** Join the editable archive by season and event for both robot views. */
function readSeasons($: CheerioAPI) {
  const groups = new Map<number, Season>();
  let category: keyof Season = 'awards';
  // The archive includes a nested season section. Walk entries in document order.
  for (const element of $('section, section.award-block > .row').toArray()) {
    const record = $(element);
    if (record.is('section')) {
      if (record.text().trim() === 'Competitions') category = 'competitions';
      continue;
    }
    if (!record.children().length && !record.text().trim()) continue;
    const title = record.find('h1,h2,h3').first().text().replace(/\s+/g, ' ').trim();
    const date = record.find('p').first().text().trim();
    const year = Number((category === 'competitions' ? /^(20\d{2})\b/.exec(title)?.[1] : undefined)
      ?? /\b(20\d{2})$/.exec(date)?.[1] ?? /\b(20\d{2})\b/.exec(title)?.[1]);
    if (!title || !Number.isInteger(year)) throw new Error('Competition or award is missing its title or season: ' + title);
    const image = record.find('img').first().clone().removeAttr('class width height style');
    if (image.attr('srcset')) image.attr('sizes', '(max-width: 680px) 100vw, 670px');
    const group = groups.get(year) ?? { awards: [], competitions: [] };
    group[category].push({ title, date, image: image.length ? image.toString() : undefined });
    groups.set(year, group);
  }

  const seasons = new Map<number, Event[]>();
  for (const [year, group] of groups) {
    const events = new Map(group.competitions.map(entry => {
      const title = entry.title.replace(/^20\d{2}\s+/, '').replace('San Fransisco', 'San Francisco');
      return [eventKey(title), { ...entry, title, awards: [] as Entry[] }] as const;
    }));
    if (events.size !== group.competitions.length) throw new Error('Duplicate competition name in ' + year);
    for (const entry of group.awards) {
      const award = awardResult(entry.title);
      const competition = events.get(eventKey(award.event));
      if (!competition) throw new Error(`No matching competition for the ${year} award: ${entry.title}`);
      competition.awards.push({ ...entry, title: award.result });
    }
    seasons.set(year, [...events.values()].map(event => ({
      ...event,
      tbaCode: tbaBySeason[String(year)]?.[eventKey(event.title)],
    })));
  }
  return seasons;
}

const seasons = readSeasons(load(pageBody(parse(historySource)), null, false));

export function robotAwardPills($: CheerioAPI, year: number) {
  const awards = (seasons.get(year) ?? []).flatMap(event => event.awards);
  if (!awards.length) return '';
  const pills = $('<ul class="competition-awards robot-award-pills" aria-label="Awards" role="list"></ul>');
  const counts = new Map<string, number>();
  for (const award of awards) {
    // Keep the division on the event page, but group the same award on the robot card.
    const title = award.title.replace(/\s+\([^()]+ Division\)$/i, '');
    counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  for (const [title, count] of counts) {
    pills.append($('<li></li>').attr('data-award-count', String(count)).append(
      $('<span></span>').text(title),
      $('<span class="robot-award-count"></span>').text('x' + count),
    ));
  }
  return pills;
}

export function robotCompetitionDetails($: CheerioAPI, year: number) {
  const events = seasons.get(year) ?? [];
  const section = $('<section id="competitions" class="competition-season" aria-labelledby="competitions-heading"></section>')
    .attr('data-season', String(year));
  const inner = $('<div class="competition-season-inner"></div>').append('<h2 id="competitions-heading">Competitions and Awards</h2>');
  if (!events.length) return section.append(inner.append('<p>No competition results listed.</p>'));
  const list = $('<ul class="competition-list" role="list"></ul>');
  for (const event of events) {
    const card = $('<li class="competition-card"></li>');
    const photo = event.image ?? event.awards.find(entry => entry.image)?.image;
    if (photo) card.append($('<div class="competition-photo"></div>').append(photo));
    const heading = $('<h3></h3>');
    const eventCode = event.tbaCode;
    if (eventCode) {
      heading.append($('<a class="competition-tba"></a>')
        .attr('href', 'https://www.thebluealliance.com/event/' + eventCode)
        .attr('aria-label', event.title + ' on The Blue Alliance')
        .text(event.title));
    } else {
      heading.text(event.title);
    }
    const info = $('<div class="competition-entry"></div>').append(heading);
    if (event.date) info.append(displayDate($, event.date));
    if (event.awards.length) {
      const awards = $('<ul class="competition-awards" aria-label="Awards"></ul>');
      for (const award of event.awards) {
        const item = $('<li></li>').append($('<span></span>').text(award.title));
        // The archive lists a few award dates differently from the event date. Preserve both.
        if (award.date && award.date.replace(/^0/, '') !== event.date.replace(/^0/, '')) item.append(displayDate($, award.date));
        awards.append(item);
      }
      info.append($('<div class="competition-awards-panel"></div>').append($('<strong></strong>').text('Awards'), awards));
    }
    list.append(card.append(info));
  }
  return section.append(inner.append(list));
}
