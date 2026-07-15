# Judge guide

ARIA Journey answers one question: **can an AI agent complete a real web task when it receives only the accessibility tree?**

## Three-minute proof

1. Start the app and open <http://localhost:3000>.
2. Leave **Broken accessibility tree** selected and run the prefilled journey.
3. Expected result: GPT-5.6 selects 2:00 PM, then declares a grounded barrier because Continue is generic text rather than an operable named control.
4. Choose **Load the repaired fixture** from the result.
5. Run the identical goal again.
6. Expected result: GPT-5.6 selects 2:00 PM, activates the named Continue button, and verifies the confirmation.
7. Download the Codex repair brief to inspect the action trace, suggested repair, and exact ARIA observation.

The broken and repaired pages are visually similar. The meaningful difference is in the accessibility tree.

## Local setup

```powershell
pnpm install
Copy-Item .env.example .env
# Add a project-scoped OPENAI_API_KEY to .env
pnpm run setup-browser
pnpm start
```

Requirements: Node.js 22+, pnpm, an OpenAI project key with GPT-5.6 access, and Chromium, Chrome, or Edge.

The hosted judge build is restricted to the two included proof fixtures and rate-limited to protect the project’s API credits. A local clone retains the full authorized-URL workflow.

## What the model receives

- the developer’s plain-language goal
- a Playwright ARIA snapshot
- prior bounded actions and results
- the remaining step budget

It does **not** receive screenshots, CSS layout, pixel coordinates, or computer-vision output.

## Allowed actions

The server executes only an enumerated action set: activate a named control, fill a named field, select a named option, press a keyboard key, declare success with evidence, or declare a barrier with evidence and a suggested repair.

## Safety and scope

ARIA Journey is an early-warning developer tool, not an accessibility certification service. It does not simulate the subjective experience of blindness or replace testing by blind people and accessibility professionals.

The prototype blocks private and reserved network targets, unsafe protocols, embedded credentials, service workers, downloads, popups, unsafe redirects, and concurrent runs. Public deployments should remain access-controlled and host-allowlisted.
