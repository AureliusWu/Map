// Public Pages cannot host an application proxy itself. Other installations
// may serve the proxy at a root-relative path on their own origin.
export function mapProxy(value: string, absoluteOnly = false): string | null {
  const host = value.trim().replace(/\/$/u, "");
  if (!host || /[\s\\?#@]/u.test(host)) return null;
  const local = host.startsWith("/") && !host.startsWith("//");
  if (local ? absoluteOnly : !/^https:\/\/[^/]/u.test(host)) return null;
  let url: URL;
  try {
    url = new URL(host, "https://deployment.invalid");
  } catch {
    return null;
  }
  if (
    url.username ||
    url.password ||
    !url.pathname.endsWith("/_AMapService") ||
    url.pathname.startsWith("//")
  )
    return null;
  return local ? url.pathname : url.href;
}
