import { load, type CheerioAPI } from 'cheerio';
import { parse } from 'yaml';
import studentLeaders from '../../config/student-executives.json';
import mentorRoster from '../../config/mentor-roster.json';
import mentorSource from '../content/pages/core/mentors.yml?raw';
import { pageBody } from './page-content.mjs';

export function renderStudentExecutives($: CheerioAPI) {
  const lists = $('[data-student-executives], #student-executives .team-profile-list');
  lists.each((_, list) => {
    for (const { name, role, photo } of studentLeaders.executives) {
      const card = $('<li class="team-profile team-profile--executive"></li>');
      if (photo) {
        card.append($('<img class="team-executive-photo" alt="" width="720" height="900" loading="lazy" decoding="async">').attr('src', photo));
      }
      $(list).append(card.append($('<div class="team-profile-copy"></div>').append(
        $('<h3></h3>').text(name), $('<p class="team-profile-role"></p>').text(role),
      )));
    }
  });
}

export function renderTeamDirectory($: CheerioAPI) {
  renderStudentExecutives($);
  const legacy = load(pageBody(parse(mentorSource)), null, false);
  const list = $('#mentors .team-profile-list');
  const profiles = new Map(legacy('.div-block-26').toArray().map(profile => {
    const original = legacy(profile);
    return [original.find('.profile-name').first().text().trim(), original] as const;
  }));
  for (const { name } of mentorRoster.mentors) {
    const original = profiles.get(name);
    const title = original?.find('.member-position').first().text().trim() || 'Mentor';
    const card = $('<li class="team-profile"></li>');
    const photo = original?.find('img').first();
    if (photo?.attr('src')) {
      const image = $('<img class="team-profile-photo" alt="" loading="lazy" decoding="async">')
        .attr('src', photo.attr('src')!);
      if (photo.attr('srcset')) image.attr('srcset', photo.attr('srcset')!).attr('sizes', '(max-width: 620px) 140px, 220px');
      card.append(image);
    }
    const text = $('<div class="team-profile-copy"></div>').append($('<h3></h3>').text(name));
    if (title) text.append($('<p class="team-profile-role"></p>').text(title));
    original?.find('p').not('.member-position').each((_, paragraph) => {
      const copy = legacy(paragraph).text().trim();
      if (copy) text.append($('<p class="team-profile-bio"></p>').text(copy));
    });
    list.append(card.append(text));
  }
}
