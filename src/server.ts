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

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(path.join(root, "public")));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, model: process.env.OPENAI_MODEL || "gpt-5.6", apiKeyConfigured: Boolean(process.env.OPENAI_API_KEY) });
});

app.post("/api/journeys", async (request, response) => {
  const { url, goal, maxSteps = 10 } = request.body as { url?: unknown; goal?: unknown; maxSteps?: unknown };
  if (typeof url !== "string" || typeof goal !== "string" || typeof maxSteps !== "number") {
    response.status(400).json({ error: "Provide url and goal strings plus a numeric maxSteps." });
    return;
  }
  try {
    response.json(await runJourney({ url, goal, maxSteps }));
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

app.listen(port, () => {
  console.log(`Accessibility Journey Agent running at http://localhost:${port}`);
});
