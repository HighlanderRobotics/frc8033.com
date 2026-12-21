import website from './website.json' with { type: 'json' };

export { website };

// Default to GitHub Pages previews; production uses the domain root.
// Explicit environment overrides still support temporary hosts.
const production = process.env.SITE_PROFILE === 'production';
export const site = process.env.SITE_URL || (production ? website.productionOrigin : website.githubPagesOrigin);
const segments = (process.env.BASE_PATH ?? (production ? '/' : website.githubPagesPath)).split('/').filter(Boolean);
export const basePath = segments.length ? '/' + segments.join('/') + '/' : '/';

export const applicationOpening = `Applications for the ${website.applications.season} season will open in ${website.applications.opens}.`;
