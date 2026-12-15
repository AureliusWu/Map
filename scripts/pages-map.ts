import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { mapProxy } from "../src/map/serviceHost.ts";

export function resolvePagesMap(key: string, host: string) {
  // A legacy Web Key does not constitute permission to embed a test code.
  if (!host.trim())
    return { mode: "point-directory", serviceHost: "" } as const;
  const serviceHost = mapProxy(host, true);
  if (!serviceHost || !key.trim())
    throw Error(
      "Pages requires AMAP_WEB_KEY and an HTTPS /_AMapService proxy without credentials, query or fragment",
    );
  return { mode: "proxy", serviceHost } as const;
}

export function checkMapBuild(env: Record<string, string | undefined>) {
  if (env.VITE_AMAP_TEST_SECURITY_CODE?.trim())
    throw Error(
      "Remove VITE_AMAP_TEST_SECURITY_CODE before serving or building. Use a server-side proxy.",
    );
  if (
    env.VITE_AMAP_WEB_KEY?.trim() &&
    !mapProxy(env.VITE_AMAP_SERVICE_HOST ?? "")
  )
    throw Error("AMap Web Key requires a valid /_AMapService proxy");
}

export function verifyPagesMap(
  directory: string,
  mode: string,
  webKey: string,
  host: string,
) {
  const key = webKey.trim();
  const config = resolvePagesMap(key, host);
  if (mode !== config.mode) throw Error("Unexpected Pages map mode");
  let hasKey = false;
  let hasHost = false;
  for (const file of readdirSync(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (file.isSymbolicLink() || /^\.env(?:\.|$)|\.map$/iu.test(file.name))
      throw Error("Unexpected file in Pages output");
    if (!file.isFile()) continue;
    const bytes = readFileSync(join(file.parentPath, file.name));
    if (
      bytes.includes("securityJsCode") ||
      bytes.includes("VITE_AMAP_TEST_SECURITY_CODE")
    )
      throw Error("Direct test configuration found in Pages output");
    if (mode !== "proxy" && key && bytes.includes(key))
      throw Error("Unexpected map key in point-directory output");
    if (file.name.endsWith(".js")) {
      hasKey ||= bytes.includes(key);
      hasHost ||= bytes.includes(config.serviceHost);
    }
  }
  if (mode === "proxy" && (!hasKey || !hasHost))
    throw Error("Proxy key or host missing from browser bundle");
}

if (import.meta.main) {
  const key = process.env.AMAP_KEY ?? "";
  const host = process.env.AMAP_SERVICE_HOST ?? "";
  if (process.argv[2] === "resolve") {
    const config = resolvePagesMap(key, host);
    const output = process.env.GITHUB_OUTPUT;
    if (!output) throw Error("GITHUB_OUTPUT is required");
    appendFileSync(
      output,
      `mode=${config.mode}\nservice_host=${config.serviceHost}\n`,
    );
    console.log("Pages map mode: " + config.mode);
  } else if (process.argv[2] === "verify") {
    verifyPagesMap("dist", process.env.AMAP_MODE ?? "", key, host);
    console.log("Compiled map configuration verified");
  } else throw Error("Expected resolve or verify");
}
