import express from "express";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { assertDemoTarget, internalDemoTarget, SlidingWindowRunLimiter } from "./deployment-policy.js";
import { runJourney } from "./journey.js";

try {
  loadEnvFile(".env");
} catch {
  // Environment variables may be supplied by the shell or hosting platform.
}

const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const demoOnly = process.env.DEMO_ONLY === "true";
const demoHost = process.env.PUBLIC_DEMO_HOST || process.env.RENDER_EXTERNAL_HOSTNAME;
const perClientLimit = Math.max(1, Number(process.env.RUNS_PER_IP_PER_HOUR || 12));
const globalLimit = Math.max(perClientLimit, Number(process.env.RUNS_GLOBAL_PER_HOUR || 60));
const runLimiter = new SlidingWindowRunLimiter(perClientLimit, globalLimit);
let journeyRunning = false;

app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(root, "public")));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, model: process.env.OPENAI_MODEL || "gpt-5.6", demoOnly });
});

app.get("/api/config", (_request, response) => {
  response.json({ demoOnly });
});

app.get("/api/runs/:id/repair-brief", (request, response) => {
  const { id } = request.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    response.status(400).json({ error: "Run ID is invalid." });
    return;
  }
  response.download(path.join(root, "runs", id, "repair-brief.md"), `accessibility-repair-${id}.md`, (error) => {
    if (error && !response.headersSent) response.status(404).json({ error: "Repair brief was not found." });
  });
});

app.post("/api/journeys", async (request, response) => {
  const { url, goal, maxSteps = 10 } = request.body as { url?: unknown; goal?: unknown; maxSteps?: unknown };
  if (typeof url !== "string" || typeof goal !== "string" || typeof maxSteps !== "number") {
    response.status(400).json({ error: "Provide url and goal strings plus a numeric maxSteps." });
    return;
  }
  if (journeyRunning) {
    response.status(429).json({ error: "Another journey is already running. Try again when it finishes." });
    return;
  }
  try {
    let journeyUrl = url;
    let hostedJourney: { trustedPrivateHosts?: string[]; reportedStartUrl?: string; reportedOrigin?: string } = {};
    if (demoOnly) {
      assertDemoTarget(url, demoHost);
      const publicTarget = new URL(url);
      journeyUrl = internalDemoTarget(url, port);
      hostedJourney = {
        trustedPrivateHosts: ["127.0.0.1"],
        reportedStartUrl: publicTarget.toString(),
        reportedOrigin: publicTarget.origin
      };
    }
    const quota = runLimiter.consume(request.ip || "unknown");
    if (!quota.allowed) {
      response.set("Retry-After", String(quota.retryAfterSeconds));
      response.status(429).json({ error: "This public demo has reached its hourly journey limit. Try again later." });
      return;
    }
    journeyRunning = true;
    response.json(await runJourney({ url: journeyUrl, goal, maxSteps, ...hostedJourney }));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  } finally {
    journeyRunning = false;
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`ARIA Journey running at http://localhost:${port}`);
});
