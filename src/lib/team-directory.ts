import { load, type CheerioAPI } from 'cheerio';
import { parse } from 'yaml';
import studentLeaders from '../../config/student-executives.json';
import mentorSource from '../content/pages/core/mentors.yml?raw';
import { pageBody } from './page-content.mjs';

export function renderTeamDirectory($: CheerioAPI) {
  const executives = $('#student-executives .team-profile-list');
  for (const { name, role } of studentLeaders.executives) {
    executives.append($('<li class="team-profile"></li>').append(
      $('<div class="team-profile-copy"></div>').append(
        $('<h3></h3>').text(name), $('<p class="team-profile-role"></p>').text(role),
      ),
    ));
  }
  const legacy = load(pageBody(parse(mentorSource)), null, false);
  const list = $('#mentors .team-profile-list');
  legacy('.div-block-26').each((_, profile) => {
    const original = legacy(profile);
    const name = original.find('.profile-name').first().text().trim();
    if (!name) return;
    const title = original.find('.member-position').first().text().trim();
    const card = $('<li class="team-profile"></li>');
    const photo = original.find('img').first();
    if (photo.attr('src')) {
      const image = $('<img class="team-profile-photo" alt="" loading="lazy" decoding="async">')
        .attr('src', photo.attr('src')!);
      if (photo.attr('srcset')) image.attr('srcset', photo.attr('srcset')!).attr('sizes', '(max-width: 620px) 140px, 220px');
      card.append(image);
    }
    const text = $('<div class="team-profile-copy"></div>').append($('<h3></h3>').text(name));
    if (title) text.append($('<p class="team-profile-role"></p>').text(title));
    original.find('p').not('.member-position').each((_, paragraph) => {
      const copy = legacy(paragraph).text().trim();
      if (copy) text.append($('<p class="team-profile-bio"></p>').text(copy));
    });
    list.append(card.append(text));
  });
}
