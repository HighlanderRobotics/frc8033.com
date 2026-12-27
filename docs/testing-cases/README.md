# Accepted testing knowledge

Record durable lessons from reviewed test improvements here: intended user
behavior, the regression that exposed a gap, why an assertion is useful, and
limits on verification. Future AI runs read these notes and accepted tests.
This persists useful repository context; it does not retrain the model.

Current requirements:

- Directory URLs work at `/` and `/frc8033.com/`, retain query strings and
  fragments, and never receive a deployment prefix twice.
- Navigation works on mobile and with a keyboard, closes on Escape, and returns
  focus to the relevant control.
- Robot navigation and the sitemap use year URLs; old bookmarks redirect to the
  matching year without losing their query or fragment.
- Search uses the built Pagefind index and returns usable prefixed links.
- The robot model loads on demand, reports failures, retains zoom updates
  already consumed by OrbitControls, and avoids idle/offscreen drawing.
- Tests never submit external forms, write to Google Drive, or depend on
  third-party embed availability.
- Flagged contact messages with legitimate or uncertain AI verdicts are emailed
  to the team inbox. A spam verdict or failed AI review keeps the message held.
  Worker tests mock both AI and email delivery.
- The FAQ visual check waits for bundled Heebo fonts before comparing screenshots.
  The Linux Firefox job uses Xvfb and Mesa so the real WebGL viewer is exercised.
- Screenshot updates require design review and are excluded from AI proposals.

- Editable CMS content preserves ordinary semantic text (including dates and
  abbreviations). Unknown elements fail publishing rather than silently
  deleting content; active/foreign-namespace subtrees remain excluded.
  Every approved video, including shared footer embeds, uses the CSP-approved
  privacy-enhanced host and fixed iframe permissions.
