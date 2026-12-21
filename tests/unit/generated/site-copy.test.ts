import { load } from 'cheerio';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import aboutSource from '../../../src/content/pages/core/about-the-team.yml?raw';
import faqSource from '../../../src/content/pages/core/faq.yml?raw';
import { website } from '../../../config/site.mjs';
import { pageBody } from '../../../src/lib/page-content.mjs';
import { presentContent } from '../../../src/lib/presentation';

test('the About metrics and introduction use the same current student count', () => {
  const about = parse(aboutSource);
  const $ = load(presentContent(pageBody(about), about.route));
  const { currentStudents } = website.statistics;
  expect($('.features-block').filter((_, el) => $(el).text().includes('Current Students')).text())
    .toContain(currentStudents);
  expect($('.hero-heading-left p').first().text()).toContain(`${currentStudents} students`);
});

test('the FAQ explains district competition rather than regionals', () => {
  const faq = parse(faqSource);
  const $ = load(presentContent(pageBody(faq), faq.route));
  expect($('main, body').text()).toContain('Northern California District Championship');
  expect($('main, body').text()).not.toMatch(/two regionals/i);
  expect($('[data-site-value=registrationFee]').text()).toBe(website.registrationFee);
});

test('unknown site values fail instead of rendering an empty statistic', () => {
  expect(() => presentContent('<p data-site-value="currentStudnets"></p>', '/'))
    .toThrow("Unknown site value 'currentStudnets'");
});
