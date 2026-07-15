export const INTERACTIVE_ROLES = [
  "button",
  "link",
  "textbox",
  "checkbox",
  "radio",
  "combobox",
  "option",
  "spinbutton",
  "slider",
] as const;

export type InteractiveRole = (typeof INTERACTIVE_ROLES)[number];

export type JourneyAction =
  | { kind: "click"; role: InteractiveRole; name: string; reason: string }
  | { kind: "fill"; role: "textbox" | "spinbutton"; name: string; value: string; reason: string }
  | { kind: "select"; role: "combobox"; name: string; value: string; reason: string }
  | { kind: "press"; key: "Tab" | "Shift+Tab" | "Enter" | "Space" | "Escape"; reason: string }
  | { kind: "success"; evidence: string; reason: string }
  | { kind: "barrier"; barrier: string; evidence: string; suggestedFix: string; reason: string };

export interface JourneyStep {
  index: number;
  observation: string;
  action: JourneyAction;
  result: string;
  url: string;
}

export interface JourneyResult {
  id: string;
  goal: string;
  startUrl: string;
  status: "success" | "barrier" | "error" | "step_limit";
  summary: string;
  steps: JourneyStep[];
  startedAt: string;
  finishedAt: string;
  model: string;
}
