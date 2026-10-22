/** Admin integration status (shared by the admin page and the web-status route). Never holds secrets. */
export type IntegrationState = "OK" | "CONFIGURED" | "OFF" | "MISCONFIGURED" | "FAILING";

export type IntegrationStatus = {
  key: string;
  name: string;
  state: IntegrationState;
  requiredForLaunch: boolean;
  summary: string;
  envVars: string[];
  details: Record<string, string>;
  liveCheck: boolean;
};

/**
 * Whether a CSP connect-src list allows connecting to `target` (an absolute URL). Supports exact
 * origins, `scheme://*.domain` and `scheme://host:*`, which is all Orvix uses.
 */
export function cspAllows(connectSrc: string, target: string): boolean {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return false;
  }
  return connectSrc.split(/\s+/).filter(Boolean).some((source) => {
    const m = source.match(/^([a-z][a-z0-9+.-]*):\/\/([^/:]+)(?::(\d+|\*))?/i);
    if (!m) return false;
    const [, scheme, host, port] = m;
    if (scheme.toLowerCase() + ":" !== url.protocol) return false;
    const hostOk = host.startsWith("*.") ? url.hostname.endsWith(host.slice(1)) : url.hostname === host.toLowerCase();
    if (!hostOk) return false;
    if (port === "*") return true;
    const defaultPort = url.protocol === "wss:" || url.protocol === "https:" ? "443" : "80";
    return (port ?? defaultPort) === (url.port || defaultPort);
  });
}
