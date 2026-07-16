const form = document.querySelector("#journey-form");
const status = document.querySelector("#status");
const result = document.querySelector("#result");
const urlInput = document.querySelector("#url");
const submitButton = form.querySelector(".run-button");
const goalInput = document.querySelector("#goal");
const maxStepsInput = document.querySelector("#max-steps");
const urlHint = document.querySelector("#url-hint");
const urlControls = document.querySelector("#url-controls");
const demoTarget = document.querySelector("#demo-target");

const fixtureUrl = (name) => `${window.location.origin}/demo/${name}.html`;
urlInput.value = fixtureUrl("broken");

fetch("/api/config")
  .then((response) => response.json())
  .then((config) => {
    if (!config.demoOnly) return;
    urlControls.hidden = true;
    demoTarget.hidden = false;
  })
  .catch(() => {
    // The journey endpoint remains the source of truth if runtime configuration is unavailable.
  });

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function actionTitle(action) {
  if (action.kind === "select") return `Select ${action.value}`;
  if (action.kind === "fill") return `Fill ${action.name}`;
  if (action.kind === "click") return `Activate ${action.name}`;
  if (action.kind === "press") return `Press ${action.key}`;
  if (action.kind === "success") return "Verify success";
  return "Declare barrier";
}

function renderStep(step) {
  return `<li class="trace-step">
    <div class="step-marker" aria-hidden="true">${step.index}</div>
    <div>
      <p class="step-kind">${escapeHtml(actionTitle(step.action))}</p>
      <p>${escapeHtml(step.action.reason)}</p>
      <p class="step-result">${escapeHtml(step.result)}</p>
      <details><summary>Accessibility-tree observation</summary><pre tabindex="0">${escapeHtml(step.observation)}</pre></details>
    </div>
  </li>`;
}

function renderResult(payload) {
  const finalAction = payload.steps.at(-1)?.action;
  const duration = Math.max(0, new Date(payload.finishedAt) - new Date(payload.startedAt));
  const repair = finalAction?.kind === "barrier" ? `<div class="repair-card"><h4>Suggested repair</h4><p>${escapeHtml(finalAction.suggestedFix)}</p><h4>Grounded evidence</h4><p>${escapeHtml(finalAction.evidence)}</p></div>` : "";
  const retry = payload.status === "barrier" && payload.startUrl.includes("/demo/broken.html") ? `<button class="secondary-button" type="button" id="try-repair">Load the repaired journey</button>` : "";
  const inspect = `<a class="secondary-link" href="${escapeHtml(payload.startUrl)}" target="_blank" rel="noopener">Open tested page <span aria-hidden="true">↗</span></a>`;
  result.innerHTML = `<div class="outcome outcome-${escapeHtml(payload.status)}">
      <p class="outcome-label">Outcome</p>
      <h4>${escapeHtml(payload.status.replace("_", " "))}</h4>
      <p>${escapeHtml(payload.summary)}</p>
      <dl class="run-meta"><div><dt>Steps</dt><dd>${payload.steps.length}</dd></div><div><dt>Duration</dt><dd>${Math.round(duration / 1000)}s</dd></div></dl>
    </div>
    ${repair}
    <div class="trace"><h4>Grounded action trace</h4><ol>${payload.steps.map(renderStep).join("")}</ol></div>
    <div class="result-actions"><a class="download-link" href="/api/runs/${encodeURIComponent(payload.id)}/repair-brief">Download Codex repair brief</a>${inspect}${retry}</div>
    <p class="run-id">Run ID: <code>${escapeHtml(payload.id)}</code></p>`;
  document.querySelector("#try-repair")?.addEventListener("click", () => {
    selectFixture("fixed");
    status.textContent = "Repaired journey loaded. Run it to verify the same task succeeds.";
    submitButton.focus();
  });
}

function selectFixture(name) {
  urlInput.value = fixtureUrl(name);
  document.querySelectorAll("[data-fixture]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.fixture === name));
  });
}

document.querySelectorAll("[data-fixture]").forEach((button) => {
  button.addEventListener("click", () => {
    selectFixture(button.dataset.fixture);
    status.textContent = `${button.textContent} loaded.`;
    submitButton.focus();
  });
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  submitButton.setAttribute("aria-busy", "true");
  status.textContent = "Journey running. The agent is reading the accessibility tree.";
  result.innerHTML = `<div class="running-state"><span class="pulse" aria-hidden="true"></span><p>Observing and acting without pixels…</p></div>`;
  try {
    const response = await fetch("/api/journeys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: urlInput.value, goal: goalInput.value, maxSteps: Number(maxStepsInput.value) })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Journey request failed.");
    status.textContent = `Journey finished with outcome: ${payload.status}.`;
    renderResult(payload);
    result.focus();
  } catch (error) {
    status.textContent = `Journey could not run: ${error.message}`;
    result.innerHTML = `<div class="outcome outcome-error"><h4>Journey error</h4><p>${escapeHtml(error.message)}</p></div>`;
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute("aria-busy");
  }
});
