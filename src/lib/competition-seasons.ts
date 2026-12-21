import type { CheerioAPI } from 'cheerio';
import competitionTba from '../data/competition-tba.json';

// Event keys are verified against Team 8033’s season histories on The Blue Alliance.
const tbaBySeason: Record<string, Record<string, string>> = competitionTba;

type Entry = { title: string; date: string; image?: string };
type Season = { awards: Entry[]; competitions: Entry[] };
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

/** Give the imported event list compact yearly groups without changing its source records. */
export function organizeCompetitionSeasons($: CheerioAPI) {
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

  const catalog = $('<div class="competition-seasons"></div>');
  for (const [year, group] of [...groups].sort(([a], [b]) => b - a)) {
    const row = $('<section class="competition-season"></section>').attr('data-season', String(year));
    const heading = $('<h3 class="competition-year"></h3>').text(String(year)).attr('id', 'competition-' + year);
    const list = $('<ul class="competition-list"></ul>');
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
    for (const event of events.values()) {
      const card = $('<li class="competition-card"></li>');
      const photo = event.image ?? event.awards.find(entry => entry.image)?.image;
      if (photo) card.append($('<div class="competition-photo"></div>').append(photo));
      const heading = $('<h4></h4>');
      const eventCode = tbaBySeason[String(year)]?.[eventKey(event.title)];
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
        info.append($('<div class="competition-awards-panel"></div>').append($('<h5></h5>').text('Awards'), awards));
      }
      list.append(card.append(info));
    }
    catalog.append(row.append($('<div class="competition-season-inner"></div>').append(heading, list)));
  }

  const title = $.root().children('.outreach-title').find('h1').first().text().trim();
  $.root().children().remove();
  const intro = $('<div class="collection-heading competitions-heading"></div>')
    .append($('<h2 id="competitions-heading"></h2>').text(title || 'Competitions and Awards'));
  $.root().append($('<section id="competitions" aria-labelledby="competitions-heading"></section>').append(intro, catalog));
}
