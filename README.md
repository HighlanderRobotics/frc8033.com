# Highlander Robotics — Astro replica

Originally a replica of the 24 publicly discovered pages at [frc8033.com](https://www.frc8033.com/) as of November 5, 2026. 

### Uses Astro 7, Tailwind CSS 4, Sveltia headless CMS, and Pagefind search.

## Run locally

Requires Node 22.23.4+; developed with Node 24. Run `npm ci`, `npm run check`, then `npm run preview`. Open `http://localhost:4321/frc8033.com/`.

Search is at `/frc8033.com/search/`; CMS is at `/frc8033.com/admin/`. `npm run dev` uses the same project path, but Pagefind requires a production build/preview.

## Test, commit, and push

Install test browsers after `npm ci` with `npx playwright install chromium`.
Use `npm run test:dev` while editing for unit and browser checks after saves.
Stop the watcher with Ctrl+C before a full browser run or push.

Review and stage your changes, then commit and push from a terminal:

```powershell
git status --short --branch
git diff
git add -p
git diff --cached
git commit -m "Describe the change"
git push
```

Stage new untracked files explicitly with `git add --` and their paths;
`git add -p` selects changes in tracked files. The commit hook runs unit tests.
The push hook runs `npm run test:ci`: coverage, model checks, production build,
site validation, and desktop/mobile browser tests. A failure blocks the operation.
Use the terminal for live hook output; VS Code's Git Output panel also records
Git results. GitHub repeats the checks after pushing and gates deployment.

See the [complete testing and commit guide](docs/testing.md) for every test command,
extended and AI workflows, staging examples, VS Code logging settings, reports,
and repairs for missing Playwright browsers or failed pushes.

## GitHub Pages URLs

The default local/PR URL uses `/frc8033.com/`, matching the GitHub Pages project path. The deployment workflow builds `main` for `https://frc8033.com/` at the domain root. `config/site.mjs` reads the build settings. Astro routes, imported HTML, navigation, images, CSS, Pagefind, canonical URLs, sitemap, and CMS media URLs honor this base path.

To build for a custom domain at the domain root in PowerShell:

```powershell
$env:SITE_URL = 'https://frc8033.com'
$env:BASE_PATH = '/'
npm run check
```

Clear those session overrides before returning to the GitHub Pages defaults:

```powershell
Remove-Item Env:SITE_URL, Env:BASE_PATH -ErrorAction SilentlyContinue
npm run check
```

The workflow in `.github/workflows/pages.yml` installs locked dependencies with Node 24, runs `npm run check` (including the production build and Pagefind indexing), and publishes the **contents of `dist/`** as the Pages artifact after a push to `main`. Pull requests run the same checks without deploying. A manual run is available from the Actions tab. Do not add another `frc8033.com` directory inside `dist/`; GitHub mounts the artifact at the repository path.

## Future pushes to the `main` branch, including CMS content commits, rebuild and deploy automatically.

No personal access token, repository secret, `gh-pages` branch, or manually committed build folder is needed for this deployment workflow. Organization Actions policies and environment protection rules may require an administrator to allow the listed official GitHub actions or approve the deployment.

Publishing the static site does not configure browser-based CMS sign-in. The CMS is available at `/frc8033.com/admin/` on the project URL and `/admin/` on the custom domain; use its local-repository mode or separately configure its GitHub authentication. See [contact form deployment](docs/contact-form.md) to enable and operate online contact submissions. See [URL compatibility and domain cutover](docs/url-compatibility/README.md) before connecting the domain.

Content records keep logical site-root paths such as `/robots/2023` and `/assets/...`; rendering adds the deployment prefix. New Astro components should use `withBase()` from `src/lib/urls.ts`. Preserve external links and fragment-only anchors. Downloaded CSS uses stylesheet-relative image/font URLs, so it also works under a subdirectory.

The CMS source is `src/data/admin-config.yml`; Astro generates `/frc8033.com/admin/config.yml` with the active deployment's site and upload URLs. Sitemap and robots text are generated too. A project-level `robots.txt` cannot control crawling for the entire shared `github.io` hostname; it includes the appropriate project sitemap URL.

## Documentation

- [Testing, local watch checks, CI, and AI test proposals](docs/testing.md): commands, Git hooks, workflow behavior, and GitHub setup.

- [Rendering review and fixes](docs/rendering-review/README.md): page-by-page findings, responsive results, and final control examples.

- [Audience review](docs/audience-review.md): content summary and strengths/gaps for all eight current/prospective audience groups.
- [Implementation and CMS handoff](docs/implementation.md): architecture, editing, deliberate differences, limitations, and launch requirements.
- [Archive manifest](archive/2026-11-05/manifest.json): pages, asset provenance/hashes, external destinations, and crawl exceptions.
- [Verification results](docs/verification.json): build-output checks.

- [Website feature and integration audit](docs/website-audit.md): 24 discovered public pages, external services, migration requirements, and known verification limits.
- [Website migration plan](docs/migration-plan.md): implementation steps, proposed content structure, editing workflow, and launch checks.
- [Original audit report in Word format](docs/website-audit.docx).

The audit and plan record research from November 5, 2026. Recheck service destinations and framework dependencies before implementation.

## Content and archive

- **Site settings:** `config/website.json` holds public identity, deployment host defaults, contact display, registration fee, application season/opening, and the About statistics. Change `statistics.currentStudents`, `robotsBuilt`, or `teamsUsingLovat` there, not in the pages. Values such as `80+` are display strings. Use `data-site-value="currentStudents"` on an empty element to show a shared value in a page.
- **Pages:** `src/content/pages/{core,robots,outreach}/` has one YAML file per page. Edit the page label, description, and named HTML sections. Edit one- or two-word browser titles in `config/page-titles.json`; the layout adds the site name to browser and sharing titles automatically. Keep layout classes, local paths, and the existing `route` unless intentionally changing the layout or URL. Historical results and robot specs belong in their season records; they are not current statistics.
- **Blue banners and competitions:** add or reorder entries in `config/blue-banners.json` (or **Shared website settings → Featured blue banners** in the CMS). Each banner has a year, award, event name, and The Blue Alliance event code; optionally supply a local photo. The banner uses the official reverse logo from the [FIRST branding library](https://www.firstinspires.org/brand/logos-guidelines). Edit the full competition archive in `src/content/competitions/history.yml`. It renders on Robots and the former competition URL forwards there.
- **Team directory:** Meet the Team renders names and roles from `config/student-executives.json` and mentor profiles from `core/mentors.yml`. Edit the rosters there; the old public URLs redirect to the respective sections.
- **Shared layout:** header, footer, and imported stylesheet paths are in `src/data/chrome.yml`. Search, contact form, and 404 behavior remain separate Astro components. Public contact display settings do not change the form Worker's delivery configuration.
- **CMS:** use the Main, Robot, or Outreach collection to edit page sections, or Shared website settings for editable config fields. In Chrome/Edge, select the local repository folder to work without OAuth.
- **Deployment:** use `SITE_PROFILE=production` for a domain-root build or leave it unset for the GitHub Pages project preview. `SITE_URL` and `BASE_PATH` still override the defaults for temporary hosts.

Raw HTML/text snapshots are in `archive/2026-11-05/pages/`; original CSS is in its `styles/` folder. Downloaded assets in `public/assets/` are shared by the replica. External applications, private/unlinked content, and hosted video files are outside this public crawl.

`npm run import:archive` stages YAML candidates under `archive/import-preview/` and does not overwrite editable pages. `npm run archive` refreshes snapshots and assets and then stages candidate content. Review differences and copy only the sections you want. These are maintenance commands, never build steps.

## Website TODO

- [ ] Add left-side banners to the Competitions and Awards page.
