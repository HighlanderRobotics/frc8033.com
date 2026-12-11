# Contact Form: Setup and Everyday Guide

This guide explains how the Highlander Robotics website contact form works and what to do when setting it up or troubleshooting it. The website is hosted as a static site on GitHub Pages. A Cloudflare Worker receives the form submission, checks it for spam, and sends accepted messages to the team inbox.

## What happens when someone contacts the team

1. The visitor enters their name, email address, and message on the [contact page](https://highlanderrobotics.github.io/frc8033.com/contact/).
2. Cloudflare Turnstile checks that the submission looks like it came from a person. The submit button stays disabled until this check succeeds.
3. A Cloudflare Worker checks the submission, applies rate limits and spam checks, and records flagged messages in a private Cloudflare database.
4. Normal messages go to **frc8033@piedmontmakers.org**. Messages that need an AI spam review are sent if the review says they are legitimate or uncertain. Messages identified as spam, or that cannot be reviewed safely, are held for an administrator to review.

The sender's email address is used as the reply address, so replying to the notification replies to the person who contacted the team.

## What you need access to

Ask a team administrator for access to:

- The Cloudflare account that manages `frc8033.com`.
- The `HighlanderRobotics/frc8033.com` GitHub repository, including its Actions settings.
- The `frc8033@piedmontmakers.org` inbox, to confirm it can receive messages and verify it with Cloudflare.

Do not put the Turnstile secret or other private credentials in website source code, a public GitHub variable, or a message to the team. The Turnstile **site key** is public and belongs in a GitHub Actions variable. The **secret key** belongs in Cloudflare as a Worker secret.

## Cloudflare setup

Some Cloudflare dashboard labels may change over time. Use the account that owns the team's domain and Worker.

### 1. Set up Turnstile

In Cloudflare, create a **Managed** Turnstile widget. Add the website hostnames where the form will be used, including `highlanderrobotics.github.io` and, if applicable, `frc8033.com` and `www.frc8033.com`.

Keep both values Cloudflare gives you:

- **Site key:** public value for the website build.
- **Secret key:** private value for the Worker.

### 2. Set up Cloudflare Email Sending

In Cloudflare Email Sending, onboard the sending subdomain `forms.frc8033.com` under the `frc8033.com` zone. Follow Cloudflare's instructions for any DNS records and wait until the sending domain is ready. The Worker is configured to send as `contact@forms.frc8033.com`.

Add `frc8033@piedmontmakers.org` as a verified destination address in Cloudflare. A person with access to that inbox must open Cloudflare's verification email and confirm the address. The Worker is restricted to send to this team inbox.

### 3. Set up the Worker's database and secret

From the repository root, open a terminal and sign in to Cloudflare with Wrangler:

```sh
npx wrangler login
```

The repository includes a Wrangler configuration for the Worker at `workers/contact/wrangler.jsonc`. It already contains the team's D1 database ID. Do not create a second database or replace that ID if the configured database is already present in the Cloudflare account.

If the database has not been created for this account, create it and update `database_id` in `workers/contact/wrangler.jsonc` to the ID Wrangler returns. Then initialize its tables:

```sh
npx wrangler d1 create highlander-contact
npx wrangler d1 execute highlander-contact --remote --file workers/contact/schema.sql --config workers/contact/wrangler.jsonc
```

If the database already exists and has its table, skip the create and schema steps. The Worker expects the `contact_messages` table defined in `workers/contact/schema.sql`.

Set the Turnstile secret and deploy the Worker:

```sh
npx wrangler secret put TURNSTILE_SECRET --config workers/contact/wrangler.jsonc
npx wrangler deploy --config workers/contact/wrangler.jsonc
```

When Wrangler asks for the secret, paste the Turnstile **secret key**. Do not paste it into the website or GitHub variable. After deployment, Wrangler prints the Worker URL. Copy the URL and add `/contact` to its end. That complete address is the form's submission endpoint.

## GitHub Pages setup

The static website needs two public build variables. In GitHub, open the `HighlanderRobotics/frc8033.com` repository, then go to **Settings → Secrets and variables → Actions → Variables** and add or update:

| Variable | Value |
| --- | --- |
| `PUBLIC_CONTACT_ENDPOINT` | The deployed Worker URL ending with `/contact` |
| `PUBLIC_TURNSTILE_SITE_KEY` | The Turnstile site key |

These are **repository variables**, not secrets, because the site key and endpoint are embedded in public website code. Never put `TURNSTILE_SECRET` here.

After saving the variables, run or re-run the **Build and deploy GitHub Pages** workflow from the `main` branch. The values are copied into the static build during deployment; changing a variable alone does not update the live page.

## Confirm that it works

After the Pages workflow succeeds:

1. Open the live [contact page](https://highlanderrobotics.github.io/frc8033.com/contact/) in a private browser window or refresh it without using a cached page.
2. Wait for the Turnstile check. It must appear and complete before **Send message** becomes clickable.
3. Send a harmless test message from an address you can access.
4. Confirm it arrives at `frc8033@piedmontmakers.org` and that replying goes to the test address.
5. Ask an administrator to confirm in Cloudflare that any flagged test message was handled as expected.

Do not send real visitor data as a test. Do not submit repeated tests rapidly; the Worker rate-limits submissions.

## Troubleshooting

### The button is disabled and no spam check appears

The site was probably built without one or both public variables. If the page says online messaging is not configured, check that `PUBLIC_CONTACT_ENDPOINT` and `PUBLIC_TURNSTILE_SITE_KEY` are set as GitHub Actions **variables**, then run the Pages workflow again. The endpoint must be the deployed Worker's URL ending in `/contact`.

The live page may still show the form fields while submission is unavailable. Visitors can use the email link on the page until the variables are configured and the site is rebuilt.

### The spam check never loads

Check that the browser can reach `challenges.cloudflare.com`, that the Turnstile site key matches the widget, and that the current website hostname is listed in the widget's allowed hostnames. Browser extensions or strict network filters can also prevent it from loading.

### The form says it could not confirm receipt

Check that the endpoint in the GitHub variable is the exact Worker URL ending in `/contact`, and that the Worker is deployed. Confirm that `CONTACT_ORIGINS` in `workers/contact/wrangler.jsonc` includes the website's origin. After a Worker configuration change, deploy the Worker again.

### Messages are not arriving in the team inbox

Check that Email Sending shows `forms.frc8033.com` as ready, that `frc8033@piedmontmakers.org` is verified as a destination, and that the Worker deployment has its email binding. In Cloudflare, inspect the Worker's logs and Email Sending activity. Messages may be held for review if spam screening could not make a safe decision.

### Wrangler says the workers.dev subdomain is unavailable or errors during setup

A workers.dev subdomain is an account-level Worker address, not the `forms.frc8033.com` email-sending domain. Use the deployed Worker URL that Wrangler reports. If Cloudflare says the chosen workers.dev subdomain is unavailable, follow its prompt to choose another available account subdomain, then redeploy and update `PUBLIC_CONTACT_ENDPOINT` in GitHub to the new Worker URL ending in `/contact`.

### Wrangler reports that a D1 command is missing `--command` or `--file`

The D1 command needs SQL text or a SQL file. To initialize the contact database, run the full schema command shown above, including `--file workers/contact/schema.sql`. Running only `npx wrangler d1 execute highlander-contact --remote` is incomplete.

## Where the settings live

- Website form and Turnstile integration: `src/components/ContactForm.astro`
- GitHub Pages build variables: `.github/workflows/pages.yml`
- Worker code: `workers/contact/index.mjs`
- Worker bindings and allowed website origins: `workers/contact/wrangler.jsonc`
- Database table definition: `workers/contact/schema.sql`
- Detailed operator notes: `docs/contact-form.md`
