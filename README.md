# ARIA Journey

**Can the task be completed without pixels?**

ARIA Journey is a task-level accessibility testing agent. Give it a URL and a real goal; it attempts the journey using only the page's ARIA snapshot and role/name-based keyboard-style actions. The result is a reproducible trace and a repair brief for Codex.

![ARIA Journey workbench](./docs/screenshots/aria-journey-home.png)

This is an early-warning developer tool. It does not certify WCAG compliance, emulate the subjective experience of blindness, or replace blind usability testers and accessibility professionals.

## Why it is different

Conventional accessibility scanners find rule violations. This project asks a behavioral question: can an agent that receives only the accessibility representation complete an important user task?

The agent never receives screenshots, CSS layout, visual coordinates, or computer-vision output.

The included proof fixture makes that difference visible: the broken and repaired pages look similar, but only the repaired page exposes Continue as a named, operable button. GPT-5.6 stops with a grounded barrier on the first and completes the identical journey on the second.

## Requirements

- Node.js 22 or newer
- An OpenAI API key with access to GPT-5.6
- Chromium, Chrome, or Edge

## Run locally

```powershell
pnpm install
Copy-Item .env.example .env
# Add OPENAI_API_KEY to .env, or set it in your shell.
pnpm run setup-browser
pnpm start
```

Open <http://localhost:3000>. The form is preloaded with the included intentionally broken demo journey.

You can instead set `OPENAI_API_KEY` in the shell that launches the app:

```powershell
$env:OPENAI_API_KEY='your-project-key'
pnpm start
```

Never put an API key in browser code or commit it to Git.

## Included proof fixture

- `/demo/broken.html` exposes “Continue” as generic text with a mouse-only click handler.
- `/demo/fixed.html` exposes the same action as a named native button.
- `/demo/confirmation.html` provides direct completion evidence.

The visual presentation is intentionally similar. The meaningful difference appears in the accessibility tree.

## Output

Each run writes two ignored local artifacts under `runs/<run-id>/`:

- `result.json` — complete machine-readable observations, actions, and outcomes.
- `repair-brief.md` — concise evidence and repair direction for Codex.

## Runner security boundary

- Only HTTP and HTTPS targets are accepted.
- URLs with embedded credentials are rejected.
- Private, loopback, link-local, documentation, multicast, and other reserved IP ranges are blocked after DNS resolution.
- Localhost is trusted only outside production so the included local demo can run.
- Set `ALLOWED_TARGET_HOSTS` to a comma-separated list when a deployment should restrict top-level journeys to known hosts.
- Service workers, downloads, popups, unsafe redirects, and concurrent journeys are blocked.

These controls reduce risk but do not turn the prototype into a production multi-tenant browser service. Keep public deployments access-controlled and narrowly allowlisted.

## Commands

```powershell
pnpm run typecheck
pnpm test
pnpm run check
```

## Deploy the protected public demo on Render

The repository includes a pinned Playwright `Dockerfile` and a Render Blueprint. Hosted mode is deliberately narrower than local mode:

- only the included broken and repaired proof fixtures can start a journey
- each visitor is limited to 12 journeys per hour
- the service is limited to 60 journeys per hour across all visitors
- the OpenAI key is provided only through Render's secret prompt

In Render, create a new Blueprint from this repository and provide `OPENAI_API_KEY` when prompted. Render supplies its external hostname automatically; ARIA Journey uses that value to ensure a hosted run targets its own proof fixture. The local clone remains capable of testing other authorized HTTP or HTTPS targets.

The free Render plan is selected in `render.yaml`. Upgrade the instance in Render if cold-start time or browser memory becomes a problem during evaluation or regular use.

## OpenAI Build Week provenance

This is a new codebase created during the OpenAI Build Week submission period with Codex and GPT-5.6. No source code from QuietCompanion or any prior project was reused. Earlier accessibility work informed the problem selection only.

See [SCOPE.md](./SCOPE.md) for the product boundary, acceptance criteria, and non-goals.

Visitors can follow the focused [demo guide](./DEMO_GUIDE.md). The [accessibility statement](./ACCESSIBILITY.md) records the current audit boundary. The project is available under the [MIT License](./LICENSE).
