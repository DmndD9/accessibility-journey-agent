import express from "express";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { runJourney } from "./journey.js";

try {
  loadEnvFile(".env");
} catch {
  // Environment variables may be supplied by the shell or hosting platform.
}

const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let journeyRunning = false;

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(root, "public")));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, model: process.env.OPENAI_MODEL || "gpt-5.6", apiKeyConfigured: Boolean(process.env.OPENAI_API_KEY) });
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
    journeyRunning = true;
    response.json(await runJourney({ url, goal, maxSteps }));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  } finally {
    journeyRunning = false;
  }
});

app.listen(port, () => {
  console.log(`Accessibility Journey Agent running at http://localhost:${port}`);
});
