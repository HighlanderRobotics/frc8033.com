import type { CheerioAPI } from 'cheerio';
import config from '../../config/blue-banners.json';

type Banner = { year: number; award: string; event: string; eventCode: string; image?: string };
const banners: Banner[] = config.banners;

export function renderBlueBanners($: CheerioAPI) {
  const list = $('[data-blue-banners]');
  if (!banners.length) {
    list.closest('.about-awards').remove();
    return;
  }

  for (const { year, award, event, eventCode, image } of banners) {
    if (!Number.isInteger(year) || !award.trim() || !event.trim() ||
        !new RegExp(`^${year}[a-z0-9]+$`).test(eventCode)) {
      throw new Error(`Invalid blue banner: ${year} ${award} (${eventCode})`);
    }
    const item = $('<li></li>');
    const link = $('<a class="about-banner"></a>')
      .attr('href', 'https://www.thebluealliance.com/event/' + eventCode);
    if (image) {
      if (!/^\/(assets|uploads)\//.test(image)) throw new Error('Blue banner image must be a local asset');
      link.append($('<img alt="" loading="lazy">').attr('src', image));
    }
    link.append(
      $('<span class="about-banner-year"></span>').text(String(year)),
      $('<strong></strong>').text(award),
      $('<span class="about-banner-event"></span>').text(event),
    );
    list.append(item.append(link));
  }
}
