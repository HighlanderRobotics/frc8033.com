# Website security and publishing

## What is enforced in this repository

Public Astro pages apply a baseline Content Security Policy (CSP) via an HTML
meta element which forbids plugin objects, injected base URLs, cross-origin
form submissions and unrecognized iframe hosts. The contact form submits via
fetch, and allowed video and Turnstile iframe hosts are explicit. The
separate CMS login page has its own OAuth/authentication requirements.

CMS markup in page bodies and shared navigation/footer is parsed and filtered
at build time. Supported common semantic/layout tags, local image and source
URLs, root-relative links, fragments, HTTPS/mailto/tel links and exact YouTube
embed hosts are allowed. Scripts, event attributes, embedded forms,
arbitrary data hooks, unknown tags, unsafe URL schemes, inline SVG/MathML,
and arbitrary inline styles are not. Active markup (such as scripts, forms,
SVG and MathML) is removed with its payload. Unexpected tags fail the build
rather than silently deleting editorial content; replace them with supported
semantic HTML such as `time`, `abbr` or `mark`. Approved YouTube embeds are
normalized to the privacy-enhanced host permitted by CSP in every content
region, with a fixed permission policy. The legacy video wrapper's few
dimension styles are allowed. Shared stylesheet paths must be local CSS files in
`/assets`. New interactive features belong in reviewed Astro components.
Do not treat this filtering as a substitute for reviewing repository changes:
any contributor with access to the application code or assets can alter the
published site. Give CMS content edits the same review as code.

Use specific alt text for informative images (including sponsor logos),
and empty alt text for genuinely decorative/redundant images. A logo's
accessible name must be the depicted sponsor, not its imported filename.
Contact submissions include a visible explanation of data handling, including
the possibility of AI/manual spam review and the retained message queue.

## Production response headers (administrator action)

GitHub Pages serves `dist/` as static files. It does not interpret Netlify-style
`_headers` files. An HTML meta tag cannot set HSTS, X-Content-Type-Options,
Permissions-Policy or CSP frame-ancestors. The repository therefore includes
a ready-to-review Cloudflare response-header transform rule,
[`config/cloudflare/public-response-headers.json`](../config/cloudflare/public-response-headers.json),
for the custom domain's **proxied** public traffic. It is not automatically
applied by a GitHub push. The rule intentionally excludes the CMS path, uses
a short one-day HSTS trial without includeSubDomains or preload, and allows
same-origin framing. Confirm TLS and the current proxy configuration before
activation. Use the Cloudflare dashboard's Rules → Transform Rules → Modify
Response Header flow or add the JSON rule to the existing response-header
phase ruleset (`http_response_headers_transform`); do not overwrite any existing
rules or make DNS changes. The shared github.io hostname is not covered.

After approval, test the rule on a non-production host or limited test
expression first. Validate a production root build with Chrome, Firefox and
Safari; check page navigation, search, YouTube videos, contact Turnstile and
local form behavior without externally submitting the form. Then verify live
response headers with `curl -I https://frc8033.com/` and verify `/admin/`
sign-in separately. Extend HSTS to a year only after confirming normal
operation. Do not enable includeSubDomains or preload without auditing every
team subdomain.

The baseline CSP is deliberately limited; it does not prohibit arbitrary
inline script. A stricter script-src policy requires a separate rollout:
inventory the built inline scripts, collect hashes (or refactor to external
scripts), include the actual deployed contact endpoint in connect-src, and
test Pagefind, Turnstile, YouTube, image/font variants, and robot viewer assets.
Validate a candidate as Content-Security-Policy-Report-Only on a private
preview or test hostname before enforcing it. Do not apply it to Sveltia's
CMS without verifying authentication, uploads, and preview behavior.

## Release review (administrator action)

The current CMS adapter points at `main` and every main push can deploy.
Protect `main` with a GitHub branch ruleset that requires a pull request, at
least one independent approval, resolved conversations and the required
build/browser-test checks. Do not allow routine bypasses or force pushes.
Restrict the GitHub Pages deployment environment to `main`; require a
reviewer for deployments if supported by repository policy. Restrict
Cloudflare DNS/hosting permissions to necessary administrators.

Until a supported draft/review CMS backend is configured and tested, use
Sveltia's local repository mode against a content branch, commit and open a
pull request, or edit the JSON on a branch. Preview both desktop/mobile and
the production root path before review. Do not relax main protection to
make direct remote CMS publishing work. The CMS configuration deliberately
does not assume editorial-workflow support or point at a nonexistent branch.

The six existing local text fonts now prefer lossless WOFF2 variants, with their original TTF files retained as fallbacks. All glyph order, character maps, advance metrics, font names and units per em are unchanged. Total transfer for all six falls from 257,424 bytes to 113,132 bytes (56.1%). The browser regression test checks that modern Chromium loads the six WOFF2 files without downloading the TTF fallbacks.

This document describes proposed administrator settings. The PR does not
change production DNS, Cloudflare headers, Pages deployment permissions or
GitHub rulesets.

Font licensing: the original and compressed Heebo and Russo One files are
redistributed under SIL Open Font License 1.1. The complete upstream notices
are shipped with the public font assets as [Heebo-OFL.txt](../public/assets/Heebo-OFL.txt)
and [Russo-One-OFL.txt](../public/assets/Russo-One-OFL.txt), respectively.
Their headers match the embedded original font copyright notices, including
Russo's Reserved Font Name declaration. Source notices:
[Google Fonts / Heebo](https://github.com/google/fonts/blob/main/ofl/heebo/OFL.txt)
and [Google Fonts / Russo One](https://github.com/google/fonts/blob/main/ofl/russoone/OFL.txt).
The WOFF2 forms preserve the original font metadata and glyph data; no
subsetting, renaming or added WOFF-specific metadata was performed. The
[OFL FAQ §2.2](https://openfontlicense.org/ofl-faq/) explains the requirements
for redistributing compression-only WOFF/WOFF2 versions.
