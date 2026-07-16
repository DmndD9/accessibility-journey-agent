import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { chooseAction } from "./model.js";
import type { JourneyAction, JourneyResult, JourneyStep } from "./types.js";
import { assertSafeUrl } from "./url-policy.js";

async function launchBrowser(): Promise<Browser> {
  const configured = process.env.PLAYWRIGHT_CHANNEL;
  if (configured) return chromium.launch({ headless: true, channel: configured });
  try {
    return await chromium.launch({ headless: true });
  } catch (primaryError) {
    for (const channel of ["chrome", "msedge"] as const) {
      try {
        return await chromium.launch({ headless: true, channel });
      } catch {
        // Try the next locally installed browser.
      }
    }
    throw new Error(`No compatible browser is available. Run “npm run setup-browser” once. ${primaryError instanceof Error ? primaryError.message.split("\n")[0] : ""}`.trim());
  }
}

async function perform(page: Page, action: JourneyAction): Promise<string> {
  switch (action.kind) {
    case "click":
      await page.getByRole(action.role, { name: action.name, exact: true }).first().click({ timeout: 5000 });
      return `Activated ${action.role} “${action.name}”.`;
    case "fill":
      await page.getByRole(action.role, { name: action.name, exact: true }).first().fill(action.value, { timeout: 5000 });
      return `Filled ${action.role} “${action.name}”.`;
    case "select":
      await page.getByRole(action.role, { name: action.name, exact: true }).first().selectOption({ label: action.value }, { timeout: 5000 });
      return `Selected “${action.value}” in “${action.name}”.`;
    case "press":
      await page.keyboard.press(action.key);
      return `Pressed ${action.key}.`;
    case "success":
      return `Goal completed: ${action.evidence}`;
    case "barrier":
      return `Barrier declared: ${action.barrier}`;
  }
}

function markdownFor(result: JourneyResult): string {
  const last = result.steps.at(-1);
  const lines = [
    `# Accessibility journey repair brief`,
    "",
    `- **Goal:** ${result.goal}`,
    `- **Start URL:** ${result.startUrl}`,
    `- **Outcome:** ${result.status}`,
    `- **Model:** ${result.model}`,
    "",
    `## Summary`,
    "",
    result.summary,
    "",
    `## Evidence trace`,
    ""
  ];
  for (const step of result.steps) {
    lines.push(`### Step ${step.index}`, "", `- **Action:** \`${step.action.kind}\` — ${step.action.reason}`, `- **Result:** ${step.result}`, `- **URL:** ${step.url}`, "");
  }
  if (last?.action.kind === "barrier") {
    lines.push(
      "## Repair direction", "", last.action.suggestedFix, "",
      "## Barrier evidence", "", last.action.evidence, "",
      "## Accessibility-tree observation", "", "```yaml", last.observation.slice(0, 12000), "```", ""
    );
  }
  lines.push("## Guardrail", "", "Treat this as reproducible early-warning evidence, not accessibility certification. Verify the repair with blind users and accessibility professionals.", "");
  return lines.join("\n");
}

async function saveRun(result: JourneyResult): Promise<void> {
  const directory = path.resolve("runs", result.id);
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(path.join(directory, "result.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8"),
    writeFile(path.join(directory, "repair-brief.md"), markdownFor(result), "utf8")
  ]);
}

export async function runJourney(input: {
  url: string;
  goal: string;
  maxSteps: number;
  trustedPrivateHosts?: string[];
  reportedStartUrl?: string;
  reportedOrigin?: string;
}): Promise<JourneyResult> {
  const privateHosts = input.trustedPrivateHosts ? new Set(input.trustedPrivateHosts) : undefined;
  const privateHostOption = privateHosts ? { privateHosts } : {};
  const browserStartUrl = (await assertSafeUrl(input.url, { enforceAllowlist: true, ...privateHostOption })).toString();
  const startUrl = input.reportedStartUrl ?? browserStartUrl;
  const goal = input.goal.trim();
  if (goal.length < 5 || goal.length > 500) throw new Error("Goal must be between 5 and 500 characters.");
  const maxSteps = Math.max(1, Math.min(20, Math.floor(input.maxSteps)));
  const model = process.env.OPENAI_MODEL || "gpt-5.6";
  const id = randomUUID();
  const startedAt = new Date().toISOString();
  const steps: JourneyStep[] = [];
  let browser: Browser | undefined;
  let status: JourneyResult["status"] = "error";
  let summary = "The journey ended unexpectedly.";

  try {
    browser = await launchBrowser();
    const context = await browser.newContext({ reducedMotion: "reduce", acceptDownloads: false, serviceWorkers: "block" });
    await context.route("**/*", async (route) => {
      const requestUrl = route.request().url();
      if (/^(about:|blob:|data:)/.test(requestUrl)) {
        await route.continue();
        return;
      }
      try {
        await assertSafeUrl(requestUrl, { enforceAllowlist: route.request().resourceType() === "document", ...privateHostOption });
        await route.continue();
      } catch {
        await route.abort("blockedbyclient");
      }
    });
    const page = await context.newPage();
    page.on("popup", (popup) => void popup.close());
    await page.goto(browserStartUrl, { waitUntil: "domcontentloaded", timeout: 15000 });

    const reportedPageUrl = (): string => {
      const current = new URL(page.url());
      if (!input.reportedOrigin || !privateHosts?.has(current.hostname)) return current.toString();
      return new URL(`${current.pathname}${current.search}${current.hash}`, input.reportedOrigin).toString();
    };

    const seen = new Map<string, number>();
    for (let index = 1; index <= maxSteps; index += 1) {
      const observation = await page.ariaSnapshot();
      const signature = `${reportedPageUrl()}\n${observation}`;
      const visits = (seen.get(signature) ?? 0) + 1;
      seen.set(signature, visits);
      if (visits > 2) {
        const fallbackConclusion = {
          kind: "barrier" as const,
          barrier: "The journey could not advance from the current accessible state.",
          evidence: `The same page URL and semantic snapshot were observed ${visits} times after repeated actions.`,
          suggestedFix: "Inspect the last attempted control and expose the next required action with an appropriate native element, role, and accessible name.",
          reason: "The safety boundary stopped the repeated state and converted it into a grounded barrier."
        };
        let conclusion: JourneyAction = fallbackConclusion;
        try {
          const proposedConclusion = await chooseAction({
            goal,
            observation,
            history: steps,
            remainingSteps: 0,
            model,
            forceConclusion: true
          });
          if (proposedConclusion.kind === "success" || proposedConclusion.kind === "barrier") conclusion = proposedConclusion;
        } catch {
          // Preserve the detected barrier even if the explanatory model call is unavailable.
        }
        steps.push({ index, observation, action: conclusion, result: "Journey concluded after the accessible state repeated.", url: reportedPageUrl() });
        status = conclusion.kind;
        summary = conclusion.kind === "success" ? conclusion.evidence : `${conclusion.barrier} ${conclusion.evidence}`;
        break;
      }

      const action = await chooseAction({ goal, observation, history: steps, remainingSteps: maxSteps - index + 1, model });
      let result: string;
      try {
        result = await perform(page, action);
      } catch (error) {
        result = `Action failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      steps.push({ index, observation, action, result, url: reportedPageUrl() });

      if (action.kind === "success") {
        status = "success";
        summary = action.evidence;
        break;
      }
      if (action.kind === "barrier") {
        status = "barrier";
        summary = `${action.barrier} ${action.evidence}`;
        break;
      }
    }
    if (status === "error") {
      status = "step_limit";
      summary = `The journey did not reach a verified outcome within ${maxSteps} steps.`;
    }
  } catch (error) {
    status = "error";
    summary = error instanceof Error ? error.message : String(error);
  } finally {
    await browser?.close();
  }

  const result: JourneyResult = { id, goal, startUrl, status, summary, steps, startedAt, finishedAt: new Date().toISOString(), model };
  await saveRun(result);
  return result;
}
