import { load } from 'cheerio';
import { expect, test } from 'vitest';
import about from '../../../src/content/pages/about-the-team.json';
import faq from '../../../src/content/pages/faq.json';
import { currentStudents } from '../../../src/data/team';
import { presentContent } from '../../../src/lib/presentation';

test('the About metrics and introduction use the same current student count', () => {
  const $ = load(presentContent(about.body, about.route));
  expect($('.features-block').filter((_, el) => $(el).text().includes('Current Students')).text())
    .toContain(currentStudents);
  expect($('.hero-heading-left p').first().text()).toContain(`${currentStudents} students`);
});

test('the FAQ explains district competition rather than regionals', () => {
  const $ = load(presentContent(faq.body, faq.route));
  expect($('main, body').text()).toContain('Northern California District Championship');
  expect($('main, body').text()).not.toMatch(/two regionals/i);
});
