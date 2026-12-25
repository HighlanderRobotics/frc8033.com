import { load } from 'cheerio';
import { withBase, pageUrl, srcset } from './urls';
import { linkTitle } from './page-titles';
import { sanitizeCmsMarkup } from './cms-markup';
import { organizeCompetitionSeasons } from './competition-seasons';
import robots from '../data/robots.json';
import { hiddenRobotRoutes, robotOverview } from './robot-publication.mjs';

// Keep the original finale photos, without inheriting Webflow's fixed containers.
const robotFinalePhotos: Record<string, string> = {
  '/robots/2022': '/assets/3a7525ad4e0caf5b-6547f79d968b40757b748a64_ending-background.jpeg',
  '/robots/2023': '/assets/2db32fc00b3b6deb-69e962ddfbb080d3ae4c5dc6_G87A5600.JPG',
  '/robots/2024': '/assets/abc645e50eaf071f-6735527a667e1e064f22707a_DSC_9440_Original.jpeg',
};

function prefixMarkup($: ReturnType<typeof load>) {
  $('a[href]').each((_, el) => {
    const title = linkTitle($(el).attr('href') || '');
    if (title) $(el).attr('title', title);
  });
  $('[href],[src],[poster],[action],[srcset],[style]').each((_, el) => {
    for (const attr of ['href', 'src', 'poster', 'action']) {
      const value = $(el).attr(attr);
      if (value) $(el).attr(attr, attr === 'href' ? pageUrl(value) : withBase(value));
    }
    const candidates = $(el).attr('srcset');
    if (candidates) $(el).attr('srcset', srcset(candidates));
    const style = $(el).attr('style');
    if (style) $(el).attr('style', style.replace(/url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)/g, (_, a, b, c) => `url("${withBase((a || b || c).trim())}")`));
  });
  return $.html();
}

/** Normalize imported presentation markup without changing the archived evidence or CMS source. */
export function presentContent(html: string, route: string) {
  const $ = load(html, null, false);
  sanitizeCmsMarkup($);
  if (route === robotOverview) {
    const hidden = hiddenRobotRoutes(robots);
    $('.robot-summary').filter((_, el) => hidden.has($(el).attr('href') ?? '')).remove();
  }
  if (route === '/competitions-and-awards') organizeCompetitionSeasons($);
  $('h1,h2,h3,h4').each((_, el) => {
    $(el).html(($(el).html() || '').replace(/-\s*<br\s*\/?\s*>\s*/gi, ''));
    $(el).find('br').replaceWith(' ');
  });
  $('p').filter((_, el) => !$(el).text().trim() && !$(el).find('img,iframe').length).remove();
  $('h1').slice(1).each((_, el) => { el.tagName = 'h2'; });
  // Reserve H3 for subsections within a named robot subsystem.
  $('.div-block-55 .w-richtext p').each((_, el) => {
    if ($(el).find('strong').length && $(el).text().trim() === $(el).find('strong').text().trim()) {
      $(el).replaceWith($('<h3>').text($(el).text().trim()));
    }
  });
  $('iframe[src*="youtube.com"],iframe[src*="youtube-nocookie.com"]').each((_, el) => {
    $(el).attr('src', ($(el).attr('src') || '').replace('www.youtube.com/', 'www.youtube-nocookie.com/'))
      .attr('referrerpolicy', 'strict-origin-when-cross-origin')
      .attr('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share')
      .attr('loading', 'lazy');
  });
  const sponsors = $('.sponsors.largest').attr('id', 'sponsors');
  if (route === '/') {
    // The original homepage layout sizes logos as direct children of each row.
    sponsors.closest('.body-section').addClass('homepage-sponsors');
  } else {
    $('.sponsors img').each((_, el) => {
      $(el).wrap('<div class="sponsor-logo"></div>');
    });
  }
  if (route === '/our-members') {
    $('h1').each((_, el) => { el.tagName = 'h2'; });
    $.root().prepend('<h1 class="page-heading">Student Leadership</h1>');
  }
  if (route === '/meet-the-team') {
    $('.heading-54').last().text('Our Student Executives');
    $('.button-14').each((i, el) => $(el).text(i === 0 ? 'Meet Our Mentors' : 'Meet Student Leaders'));
  }
  // A navigation-looking placeholder should never lead to the top of the page.
  if (route === '/robots/2020') $('a.w-button[href="#"]').attr('href', 'https://www.youtube.com/watch?v=crw8_wNS1BM').attr('target','_blank').attr('rel','noopener noreferrer');
  if (route === '/robots/2021') $('a.w-button[href="#"]').replaceWith('<p class="video-unavailable">Robot video not available.</p>');
  if (route === '/robots/2022') {
    $('.div-block-21').remove();
    $('.section-11').first().append('<img class="selkie-photo" src="/assets/175aa4465c4af51c-65c908a04e251835b4cff494_Selkie.jpg" alt="Selkie, the 2022 Highlander Robotics robot" width="1000" loading="eager">');
  }
  if (route.startsWith('/robots/') && route !== '/robots/overview') {
    const finale = $.root().children().last().addClass('robot-finale');
    const finalePhoto = robotFinalePhotos[route];
    if (finalePhoto) {
      finale.attr('class', 'robot-finale robot-finale--photo');
      const copy = finale.children('div').first().attr('class', 'robot-finale-copy');
      copy.children('h1,h2').each((_, heading) => { $(heading).removeAttr('class'); heading.tagName = 'h2'; });
      finale.prepend($('<img class="robot-finale-photo" alt="" loading="lazy" decoding="async">').attr('src', finalePhoto));
    }
    const robot = robots.find(robot => robot.route === route);
    if (robot) {
      $.root().prepend('<nav class="page-breadcrumb" aria-label="Breadcrumb"><a href="/robots/overview">← All Robots</a></nav>');
      if (!$('.div-block-39').length) {
        const intro = $('<div class="robot-season-intro">').append(
          $('<p class="eyebrow">').text(String(robot.year) + ' · ' + robot.game),
          $('<p>').text(robot.summary),
        );
        $('h1').first().after(intro);
      }
      if (route === '/robots/2023') {
        const introduction = $('.div-block-39 p').first();
        introduction.after($('<details class="robot-game-details">').append(
          $('<summary>').text('About the ' + robot.year + ' game'),
          $('<p>').append(introduction.contents().clone()),
        ));
        introduction.text(robot.summary);
      }
    }
    $('.div-block-55 img').each((_, el) => {
      const heading = $(el).parent().find('h2').first().text();
      if (!$(el).attr('alt')) $(el).attr('alt', `${$('h1').first().text()} — ${heading}`);
      $(el).attr('sizes', '(max-width: 767px) calc(100vw - 84px), 380px');
    });
  }
  if (route.startsWith('/outreach/') && route !== '/outreach/overview') $.root().prepend('<nav class="page-breadcrumb" aria-label="Breadcrumb"><a href="/outreach/overview">← All Outreach Seasons</a></nav>');
  if (route === '/outreach/2019') {
    // The original retains its EXIF orientation; Webflow's resized copies do not.
    $('.award-block').filter((_, el) => $(el).find('h2').text().trim() === 'Open House').attr('id', 'open-house').find('img')
      .removeAttr('srcset').removeAttr('sizes')
      .attr('alt', 'Highlander Robotics founders demonstrating their robot at the February 2020 Open House');
  }
  // Remove layout line breaks from prose while retaining explicit lists and sections.
  $('.migration-faq .w-dropdown-list').find('br').replaceWith(' ');
  $('.migration-faq summary .w-icon-dropdown-toggle').remove();
  $('.migration-faq summary').append('<span class="faq-symbol" aria-hidden="true"></span>');
  return prefixMarkup($);
}

export function presentFooter(html: string, route: string) {
  const $ = load(html, null, false);
  sanitizeCmsMarkup($);
  $('a[aria-current]').removeAttr('aria-current').removeClass('w--current');
  $(`a[href="${route}"]`).attr('aria-current', 'page');
  $('.footer-brand img').attr('alt', '8033 Highlander Robotics');
  $('.footer-social-link').each((_, el) => {
    const href = $(el).attr('href') || '';
    $(el).attr('aria-label', href.includes('youtube') ? 'YouTube' : href.includes('instagram') ? 'Instagram' : 'GitHub');
  });
  $('.footer-dark').get(0)!.tagName = 'footer';
  return prefixMarkup($);
}
