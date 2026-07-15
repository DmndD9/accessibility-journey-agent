const form = document.querySelector("#journey-form");
const status = document.querySelector("#status");
const result = document.querySelector("#result");
const urlInput = document.querySelector("#url");
urlInput.value = `${window.location.origin}/demo/broken.html`;

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  const data = new FormData(form);
  button.disabled = true;
  status.textContent = "Journey running. This can take several moments.";
  result.replaceChildren();
  try {
    const response = await fetch("/api/journeys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: data.get("url"), goal: data.get("goal"), maxSteps: Number(data.get("maxSteps")) })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Journey request failed.");
    status.textContent = `Journey finished with outcome: ${payload.status}.`;
    const finalAction = payload.steps.at(-1)?.action;
    const repair = finalAction?.kind === "barrier" ? `<h4>Suggested repair</h4><p>${escapeHtml(finalAction.suggestedFix)}</p><h4>Grounded evidence</h4><p>${escapeHtml(finalAction.evidence)}</p>` : "";
    result.innerHTML = `<h3>${escapeHtml(payload.status.replace("_", " "))}</h3><p>${escapeHtml(payload.summary)}</p>${repair}<details><summary>Review ${payload.steps.length} journey steps</summary><ol>${payload.steps.map((step) => `<li><p><strong>${escapeHtml(step.action.kind)}</strong>: ${escapeHtml(step.action.reason)}</p><p>${escapeHtml(step.result)}</p></li>`).join("")}</ol></details><p><a href="/api/runs/${encodeURIComponent(payload.id)}/repair-brief">Download the Codex repair brief</a></p><p>Run ID: <code>${escapeHtml(payload.id)}</code></p>`;
    result.focus();
  } catch (error) {
    status.textContent = `Journey could not run: ${error.message}`;
  } finally {
    button.disabled = false;
  }
});
