import type { CheerioAPI } from 'cheerio';

type Entry = { title: string; date: string; image?: string };
type Season = { awards: Entry[]; competitions: Entry[] };
const months = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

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
    if (image.attr('srcset')) image.attr('sizes', '44px');
    const group = groups.get(year) ?? { awards: [], competitions: [] };
    group[category].push({ title, date, image: image.length ? image.toString() : undefined });
    groups.set(year, group);
  }

  const catalog = $('<div class="competition-seasons"></div>');
  for (const [year, group] of [...groups].sort(([a], [b]) => b - a)) {
    const row = $('<section class="competition-season"></section>').attr('data-season', String(year));
    const heading = $('<h2 class="competition-year"></h2>').text(String(year)).attr('id', 'competition-' + year);
    const list = $('<ul class="competition-track" tabindex="0"></ul>').attr('aria-labelledby', 'competition-' + year);
    for (const [label, entries] of [['Competition', group.competitions], ['Award', group.awards]] as const) {
      for (const { title, date, image } of entries) {
        const card = $('<li class="competition-card"></li>');
        const top = $('<div class="competition-card-top"></div>');
        if (image) top.append(image);
        top.append($('<span class="competition-kind"></span>').text(label));
        const shortTitle = title.replace(new RegExp(`^${year}\\s+|\\s+(?:-\\s+)?${year}$`, 'g'), '');
        const heading = $('<h3></h3>').text(shortTitle || title);
        const numeric = /^(0?[1-9]|1[0-2])\/(20\d{2})$/.exec(date);
        card.append(top, heading);
        if (numeric) {
          const [, month, y] = numeric;
          card.append($('<time></time>').attr('datetime', y + '-' + month.padStart(2, '0'))
            .text(months.format(new Date(Date.UTC(Number(y), Number(month) - 1, 1)))));
        } else if (date) card.append($('<span class="competition-date"></span>').text(date));
        list.append(card);
      }
    }
    catalog.append(row.append(heading, list));
  }

  $.root().children().not('.outreach-title').remove();
  $.root().append(catalog);
}
