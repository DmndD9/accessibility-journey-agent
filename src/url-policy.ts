import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

type LookupAddress = { address: string; family: number };
type LookupFn = (hostname: string) => Promise<LookupAddress[]>;

const blockedIpv4 = new BlockList();
const blockedIpv6 = new BlockList();

for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24],
  ["224.0.0.0", 4], ["240.0.0.0", 4]
] as const) blockedIpv4.addSubnet(network, prefix, "ipv4");

for (const [network, prefix] of [
  ["::", 128], ["::1", 128], ["::ffff:0:0", 96], ["64:ff9b:1::", 48],
  ["100::", 64], ["2001:2::", 48], ["2001:10::", 28], ["2001:db8::", 32],
  ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]
] as const) blockedIpv6.addSubnet(network, prefix, "ipv6");

function envSet(name: string): Set<string> {
  return new Set((process.env[name] || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean));
}

function normalizeHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").toLowerCase();
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return true;
  return family === 6 ? blockedIpv6.check(address, "ipv6") : blockedIpv4.check(address, "ipv4");
}

const defaultLookup: LookupFn = async (hostname) => dnsLookup(hostname, { all: true, verbatim: true });

export async function assertSafeUrl(raw: string, options: {
  enforceAllowlist?: boolean;
  allowedHosts?: Set<string>;
  privateHosts?: Set<string>;
  lookup?: LookupFn;
} = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Target URL is invalid.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http and https targets are allowed.");
  if (url.username || url.password) throw new Error("Target URLs cannot contain embedded credentials.");

  const hostname = normalizeHostname(url.hostname);
  const allowedHosts = options.allowedHosts ?? envSet("ALLOWED_TARGET_HOSTS");
  if (options.enforceAllowlist && allowedHosts.size > 0 && !allowedHosts.has(hostname)) {
    throw new Error(`Target host “${hostname}” is not on the configured allowlist.`);
  }

  const localDefaults = process.env.NODE_ENV === "production" ? new Set<string>() : new Set(["localhost", "127.0.0.1", "::1"]);
  const privateHosts = options.privateHosts ?? localDefaults;
  if (privateHosts.has(hostname)) return url;

  const literalFamily = isIP(hostname);
  const addresses = literalFamily ? [{ address: hostname, family: literalFamily }] : await (options.lookup ?? defaultLookup)(hostname);
  if (addresses.length === 0) throw new Error(`Target host “${hostname}” did not resolve.`);
  if (addresses.some(({ address }) => isBlockedAddress(address))) {
    throw new Error(`Target host “${hostname}” resolves to a private or reserved network address.`);
  }
  return url;
}
