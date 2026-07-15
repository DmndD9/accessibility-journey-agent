import assert from "node:assert/strict";
import test from "node:test";
import { parseAction } from "./model.js";

test("parses a role-based click", () => {
  assert.deepEqual(
    parseAction('{"kind":"click","role":"button","name":"Continue","reason":"Advance the journey"}'),
    { kind: "click", role: "button", name: "Continue", reason: "Advance the journey" }
  );
});

test("rejects a click without an accessible name", () => {
  assert.throws(() => parseAction('{"kind":"click","role":"button","reason":"Guess"}'));
});

test("parses a barrier with evidence", () => {
  const action = parseAction('{"kind":"barrier","barrier":"No operable submit control","evidence":"The snapshot ends after the email textbox","suggestedFix":"Use a named button element","reason":"The task cannot advance"}');
  assert.equal(action.kind, "barrier");
});
