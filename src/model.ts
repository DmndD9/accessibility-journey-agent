import { INTERACTIVE_ROLES, type JourneyAction, type JourneyStep } from "./types.js";

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "role", "name", "value", "key", "evidence", "barrier", "suggestedFix", "reason"],
  properties: {
    kind: { enum: ["click", "fill", "select", "press", "success", "barrier"] },
    role: { anyOf: [{ enum: [...INTERACTIVE_ROLES] }, { type: "null" }] },
    name: { type: ["string", "null"] },
    value: { type: ["string", "null"] },
    key: { anyOf: [{ enum: ["Tab", "Shift+Tab", "Enter", "Space", "Escape"] }, { type: "null" }] },
    evidence: { type: ["string", "null"] },
    barrier: { type: ["string", "null"] },
    suggestedFix: { type: ["string", "null"] },
    reason: { type: "string" }
  }
} as const;

function extractOutputText(payload: unknown): string {
  if (!payload || typeof payload !== "object") throw new Error("OpenAI returned an invalid response.");
  const response = payload as { output_text?: unknown; output?: unknown };
  if (typeof response.output_text === "string") return response.output_text;
  if (Array.isArray(response.output)) {
    for (const item of response.output) {
      if (!item || typeof item !== "object") continue;
      const content = (item as { content?: unknown }).content;
      if (!Array.isArray(content)) continue;
      for (const part of content) {
        if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
          return (part as { text: string }).text;
        }
      }
    }
  }
  throw new Error("OpenAI response did not contain output text.");
}

export function parseAction(text: string): JourneyAction {
  const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/\s*```$/, "");
  const value = JSON.parse(cleaned) as Record<string, unknown>;
  if (typeof value.kind !== "string" || typeof value.reason !== "string") {
    throw new Error("Model action is missing kind or reason.");
  }
  switch (value.kind) {
    case "click":
      if (!INTERACTIVE_ROLES.includes(value.role as never) || typeof value.name !== "string") break;
      return { kind: "click", role: value.role as never, name: value.name, reason: value.reason };
    case "fill":
      if ((value.role !== "textbox" && value.role !== "spinbutton") || typeof value.name !== "string" || typeof value.value !== "string") break;
      return { kind: "fill", role: value.role, name: value.name, value: value.value, reason: value.reason };
    case "select":
      if (value.role !== "combobox" || typeof value.name !== "string" || typeof value.value !== "string") break;
      return { kind: "select", role: value.role, name: value.name, value: value.value, reason: value.reason };
    case "press":
      if (!["Tab", "Shift+Tab", "Enter", "Space", "Escape"].includes(String(value.key))) break;
      return { kind: "press", key: value.key as "Tab", reason: value.reason };
    case "success":
      if (typeof value.evidence !== "string") break;
      return { kind: "success", evidence: value.evidence, reason: value.reason };
    case "barrier":
      if (typeof value.barrier !== "string" || typeof value.evidence !== "string" || typeof value.suggestedFix !== "string") break;
      return { kind: "barrier", barrier: value.barrier, evidence: value.evidence, suggestedFix: value.suggestedFix, reason: value.reason };
  }
  throw new Error(`Invalid model action: ${cleaned}`);
}

export async function chooseAction(input: {
  goal: string;
  observation: string;
  history: JourneyStep[];
  remainingSteps: number;
  model: string;
  forceConclusion?: boolean;
}): Promise<JourneyAction> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not configured.");

  const history = input.history.map((step) => ({
    index: step.index,
    action: step.action,
    result: step.result,
    url: step.url
  }));
  const conclusionRule = input.forceConclusion
    ? "The accessible state has now repeated. Return success only if this snapshot directly proves the goal is complete; otherwise return a barrier that names the missing or unusable control, quotes exact evidence from the snapshot, and suggests a concrete semantic repair. Do not choose another interactive action."
    : "Do not repeat an action that already succeeded without changing the accessible state. Declare a barrier when no available accessible control can advance the task.";
  const instructions = `You are a bounded accessibility journey agent. You are blindfolded: the ARIA snapshot below is your entire perception of the page. Never infer visual content, coordinates, or controls that are absent from it. Work toward the stated goal using one allowed action at a time. Use exact accessible roles and names from the snapshot. Declare success only when the snapshot contains direct evidence that the goal is complete. ${conclusionRule} Do not claim WCAG certification or simulate a person's feelings. Return exactly one JSON object matching the provided schema. Every field is required by the schema; use null for fields that do not apply to the chosen action.`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: input.model,
      reasoning: { effort: "low" },
      max_output_tokens: 900,
      instructions,
      input: JSON.stringify({
        goal: input.goal,
        remainingSteps: input.remainingSteps,
        history,
        ariaSnapshot: input.observation.slice(0, 24000)
      }),
      text: {
        format: {
          type: "json_schema",
          name: "journey_action",
          strict: true,
          schema: RESPONSE_SCHEMA
        }
      }
    })
  });
  if (!response.ok) throw new Error(`OpenAI request failed (${response.status}): ${await response.text()}`);
  return parseAction(extractOutputText(await response.json()));
}
