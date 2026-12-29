# AI pull request review

The [AI review workflow](../.github/workflows/ai-review.yml) follows Lovat's
OpenRouter convention. It posts one advisory summary with high-confidence,
actionable defects and validated file/line locations. New commits update the
same bot comment; rerunning an already-reviewed revision does not call the
model or post duplicate findings. A clean result is not approval.

## Configuration

Under repository **Settings → Secrets and variables → Actions**:

- Secret: `OPENROUTER_API_KEY` (required to enable model calls).
- Variable: `OPENROUTER_MODEL` (optional; defaults to Lovat's
  `z-ai/glm-5.3-flash`).

No model call is made when the secret is absent. The workflow begins reviewing
eligible PRs once the workflow and trusted script exist on main. It is
independent of the existing AI test-proposal workflow and requires no
deployment or branch-protection changes. Keep this check advisory, not required.

## Trust boundary and scope

The workflow uses `pull_request_target` for PRs into main, with an explicitly
checked-out base revision, no persisted Git credential, no package installation
or cache, and only contents-read/pull-requests-write permissions. Drafts and
forks are skipped, including in the script. Never change this workflow to
checkout, install, build, or execute PR-head code: that would grant untrusted
code the review credential. The reviewer reads only GitHub file patches, not
PR titles, descriptions, attachments or full repository files.

The script sends bounded, redacted text patches to OpenRouter (provider data
collection disabled), and accepts only structured, high-confidence findings
that reference an actual added or removed line. Diff strings are untrusted
model input, not instructions. Neither the model nor its response can invoke
tools or shell commands. Model text is sanitized before publishing; logs
contain no patch text, model content, error response bodies or secret values.
Redaction is best-effort, **not a substitute for avoiding committed secrets or
private student information**. Only enable this for code suitable for external
model processing.

The input limits are 300 changed file records, 24 KB per patch and 80 KB total
serialized patches. Unsupported/binary/credential-like/lock/generated files and
incomplete or oversized patches are omitted. Review output is capped at 12
findings at confidence ≥ 0.75. The summary reports omissions and partial
coverage rather than treating skipped changes as verified. The reviewer checks
the PR's current base/head before publishing, and newer commits cancel an
older run. Only marked comments authored by GitHub Actions are updated.

A missing secret is a quiet skip. API failures, invalid model output, or timeouts
produce a nonblocking Actions warning without replacing an earlier summary;
rerun the workflow to retry. Always inspect the commit listed in the summary.
Human review, CI, and independent security checks remain required.

## Tests

Run `npm run test:unit` or
`npx vitest run tests/unit/ai-pr-review.test.mjs`. The reviewer itself only
uses Node's standard library, and tests mock both GitHub and OpenRouter; they
never call real APIs or use credentials.
