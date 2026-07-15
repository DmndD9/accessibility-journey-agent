# Accessibility Journey Agent — Build Scope

## Product sentence

A developer tool that attempts a real web task using only the page's accessibility tree and keyboard-like actions, records where the journey succeeds or fails, and produces evidence a developer can take directly into Codex for repair and verification.

## Problem

Rule-based accessibility scanners find many code-level violations, but a passing scan does not prove that a screen-reader-dependent user can complete an actual task. Developers need an early-warning tool that exposes behavioral barriers before human accessibility testing.

This tool does not certify accessibility or replace testing by blind people. It makes task-level failures easier to reproduce, understand, and fix.

## Core rule

The journey agent is blindfolded:

- It receives no screenshot, pixels, CSS layout, or visual coordinates.
- It observes a Playwright ARIA snapshot representing the accessible tree.
- It acts through a small keyboard-oriented tool set using accessible roles and names.
- Every observation and action is preserved in a human-readable trace.

## Primary user

An independent web developer or small product team that wants to answer: “Can a screen-reader-dependent user complete this important journey?”

## MVP journey

1. The developer enters a URL and a plain-language goal.
2. The app opens the page in an isolated Playwright browser session.
3. GPT-5.6 receives the goal, current ARIA snapshot, prior actions, and remaining step budget.
4. GPT-5.6 chooses one allowed action: follow a named link, activate a named button, fill a named field, select an option, press a key, go back, declare success, or declare a barrier.
5. The runner executes the action, captures the next ARIA snapshot, and appends the result to the trace.
6. The run stops on success, a declared barrier, an execution error, a loop, or the step limit.
7. The app presents the outcome, evidence, likely user impact, and a concrete repair brief suitable for Codex.
8. After the developer changes the site, the same saved journey can be rerun to verify the repair.

## Required product surfaces

- Accessible setup form: URL, goal, and maximum steps.
- Live but non-disruptive run status.
- Structured journey transcript with observations, actions, and outcomes.
- Barrier report with exact evidence from the accessible tree.
- Exportable Markdown repair brief.
- Saved local journey definition for repeatable before/after verification.
- Included broken demo site with one realistic journey that fails before repair and passes afterward.

## Technical boundary

- Fresh TypeScript codebase created during OpenAI Build Week.
- Local Node server; no Supabase, hosted database, accounts, or sign-in.
- OpenAI key stays server-side in `OPENAI_API_KEY`.
- Playwright supplies browser control and ARIA snapshots.
- GPT-5.6 performs bounded next-action reasoning and barrier explanation.
- The browser runner accepts only enumerated actions and enforces time, navigation, and step limits.
- Run artifacts are stored locally as JSON and Markdown.

## Non-goals for the hackathon

- WCAG certification or legal-compliance claims.
- Pretending to emulate the subjective experience of blindness.
- Replacing blind usability testers or accessibility professionals.
- Visual regression testing, screenshot interpretation, or contrast analysis.
- Crawling an entire website.
- Automatically editing arbitrary remote websites.
- Accounts, teams, billing, analytics, or production multi-tenancy.

## Acceptance criteria

- The model never receives a screenshot or visual coordinate.
- A developer can define and run a journey without writing test code.
- The agent can complete a valid accessible journey using role/name-based actions.
- The agent can stop and explain a genuine task-blocking barrier without inventing evidence.
- Every conclusion links back to a specific observation or failed action in the trace.
- A saved failed journey passes after the included demo site's barrier is repaired.
- The interface itself is keyboard usable, semantically structured, and screen-reader friendly.
- Setup from a clean clone is documented and takes no external service beyond OpenAI.

## Demo story

Run a goal against the intentionally broken demo site. The agent advances using only its accessibility representation, reaches a control that cannot be understood or operated through that representation, and stops with evidence. Open the exported repair brief in Codex, apply the focused source change, rerun the identical saved journey, and show it complete successfully.

## Hackathon fit

- **Technological implementation:** bounded GPT-5.6 browser reasoning, accessible-tree observations, deterministic action execution, loop detection, and reproducible traces.
- **Design:** a coherent developer workflow from goal to evidence to verified repair.
- **Potential impact:** catches task-level accessibility barriers earlier, when they are cheaper to fix.
- **Quality of idea:** evaluates the experience represented by the accessibility tree instead of adding AI prose to a conventional rule scan.

## Decisions deliberately deferred

- Product name and visual identity.
- Public hosting versus a local-only judging package.
- Optional integration with axe-core after the task runner works.
- Repo-connected automatic patching after the repair-brief workflow is proven.
