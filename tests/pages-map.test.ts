// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it, vi } from "vitest";
import viteConfig from "../vite.config";
import {
  checkMapBuild,
  resolvePagesMap,
  verifyPagesMap,
} from "../scripts/pages-map";

const key = "fixture-browser-key";
const host = "https://map.example/proxy/_AMapService";

it("旧 Web Key 单独存在时 Pages 使用点位索引，不从工作流读取临时安全码", () => {
  expect(resolvePagesMap(key, " ")).toEqual({
    mode: "point-directory",
    serviceHost: "",
  });
  const workflow = readFileSync(".github/workflows/pages.yml", "utf8");
  expect(workflow).not.toMatch(/\bAMAP_TEST_SECURITY_CODE\b|test-direct/iu);
  expect(workflow).toMatch(/VITE_AMAP_TEST_SECURITY_CODE:\s*(?:""|'')/u);
  expect(workflow).toContain(
    "steps.map_config.outputs.mode == 'proxy' && secrets.AMAP_WEB_KEY || ''",
  );
  expect(workflow).toContain("github.ref == 'refs/heads/main'");
});

it("Pages 只接受成对配置的 HTTPS 代理，禁止将凭据或查询串作为地址", () => {
  expect(resolvePagesMap(key, host + "/")).toEqual({
    mode: "proxy",
    serviceHost: host,
  });
  expect(() => resolvePagesMap("", host)).toThrow();
  for (const invalid of [
    "/_AMapService",
    "//map.example/_AMapService",
    "http://map.example/_AMapService",
    "https://map.example/other",
    "https://name:password@map.example/_AMapService",
    "https://map.example\\other/_AMapService",
    host + "?query",
    host + "#",
    host + "\nmode=proxy",
  ])
    expect(() => resolvePagesMap(key, invalid)).toThrow();
});

it("普通静态构建拒绝测试安全码和无代理的 Key，允许同源代理", () => {
  expect(() => checkMapBuild({})).not.toThrow();
  expect(() => checkMapBuild({ VITE_AMAP_WEB_KEY: key })).toThrow();
  expect(() =>
    checkMapBuild({
      VITE_AMAP_WEB_KEY: key,
      VITE_AMAP_SERVICE_HOST: "/_AMapService",
    }),
  ).not.toThrow();
  for (const serviceHost of ["", host]) {
    expect(() =>
      checkMapBuild({
        VITE_AMAP_TEST_SECURITY_CODE: "test-code",
        VITE_AMAP_WEB_KEY: key,
        VITE_AMAP_SERVICE_HOST: serviceHost,
      }),
    ).toThrow(/VITE_AMAP_TEST_SECURITY_CODE/);
  }
});

it("开发服务器读取旧 .env.local 时拒绝把测试码注入浏览器模块", () => {
  const dir = mkdtempSync(join(tmpdir(), "chronomap-vite-"));
  vi.stubEnv("CHRONOMAP_CITY_DIR", resolve("content"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("VITE_AMAP_TEST_SECURITY_CODE", undefined);
  try {
    writeFileSync(
      join(dir, ".env.local"),
      "VITE_AMAP_TEST_SECURITY_CODE=fixture-legacy-code\n",
    );
    expect(() => viteConfig({ command: "serve", mode: "development" })).toThrow(
      /VITE_AMAP_TEST_SECURITY_CODE/,
    );
  } finally {
    cwd.mockRestore();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  }
});

it("验收编译结果时检查非脚本文件和模式，代理的 Key 与地址必须同时进入 JS", () => {
  const dir = mkdtempSync(join(tmpdir(), "chronomap-pages-"));
  try {
    const verify = (mode: string, serviceHost = "") =>
      verifyPagesMap(dir, mode, key, serviceHost);
    const js = join(dir, "app.js");
    const html = join(dir, "index.html");
    writeFileSync(js, "archive");
    expect(() => verify("point-directory")).not.toThrow();
    expect(() => verify("test-direct")).toThrow();
    expect(() => verify("list-only")).toThrow();
    writeFileSync(html, key);
    expect(() => verify("point-directory")).toThrow();
    expect(() => verify("proxy", host)).toThrow();
    writeFileSync(js, key + host);
    expect(() => verify("proxy", host)).not.toThrow();
    writeFileSync(html, "securityJsCode");
    expect(() => verify("proxy", host)).toThrow();
    writeFileSync(html, "archive");
    writeFileSync(join(dir, "index.js.map"), "{}");
    expect(() => verify("proxy", host)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
