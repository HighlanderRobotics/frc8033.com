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
      link.append($('<img class="about-banner-photo" alt="" loading="lazy">').attr('src', image));
    }
    const panel = $('<span class="about-banner-panel"></span>');
    panel.append(
      $('<img class="about-banner-logo" alt="" src="/assets/first-logo-reverse.png" loading="lazy" decoding="async">'),
      $('<strong></strong>').text(award),
      $('<span class="about-banner-event"></span>').text(year + ' ' + event),
    );
    link.attr('aria-label', `${year} ${award}: ${event}`).append(panel);
    list.append(item.append(link));
  }
}
