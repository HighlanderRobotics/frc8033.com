/** Keep sections adjacent, as they were in the original markup. Editors can
 * reorder the sections without introducing another rendered wrapper. */
export const pageBody = (page) => page.sections.map((section) => section.html).join('');
