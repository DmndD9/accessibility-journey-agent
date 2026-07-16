const DEMO_START_PATHS = new Set(["/demo/broken.html", "/demo/fixed.html"]);

export function assertDemoTarget(rawUrl: string, configuredHost: string | undefined): void {
  if (!configuredHost) throw new Error("The public demo host is not configured.");
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    throw new Error("Target URL is invalid.");
  }
  const expectedHost = configuredHost.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  const isProofFixture = DEMO_START_PATHS.has(target.pathname) && !target.search && !target.hash;
  if (target.host.toLowerCase() !== expectedHost || !isProofFixture) {
    throw new Error("The hosted public demo is restricted to its included proof fixtures.");
  }
}

export function internalDemoTarget(rawUrl: string, port: number): string {
  const target = new URL(rawUrl);
  return new URL(`${target.pathname}${target.search}${target.hash}`, `http://127.0.0.1:${port}`).toString();
}

export class SlidingWindowRunLimiter {
  private readonly globalRuns: number[] = [];
  private readonly clientRuns = new Map<string, number[]>();

  constructor(
    private readonly perClientLimit: number,
    private readonly globalLimit: number,
    private readonly windowMs = 60 * 60 * 1000
  ) {}

  consume(client: string, now = Date.now()): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
    const cutoff = now - this.windowMs;
    while (this.globalRuns[0] !== undefined && this.globalRuns[0] <= cutoff) this.globalRuns.shift();
    const clientHistory = this.clientRuns.get(client) ?? [];
    while (clientHistory[0] !== undefined && clientHistory[0] <= cutoff) clientHistory.shift();

    const limitingHistory = clientHistory.length >= this.perClientLimit
      ? clientHistory
      : this.globalRuns.length >= this.globalLimit
        ? this.globalRuns
        : undefined;
    if (limitingHistory) {
      const oldestRun = limitingHistory[0] ?? now;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldestRun + this.windowMs - now) / 1000)) };
    }

    clientHistory.push(now);
    this.clientRuns.set(client, clientHistory);
    this.globalRuns.push(now);
    return { allowed: true };
  }
}
