import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  contributionSchema,
  decisionSchema,
} from "../../src/domain/contribution.ts";
import { readContentFromDisk } from "../content-io.ts";
import { openCatalog } from "./store.ts";
import type { RawContent } from "../../src/data/validate.ts";

const host = "127.0.0.1";
const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.CHRONOMAP_EDITOR_PORT ?? 4175);
const authority = `${host}:${port}`;
const origin = `http://${authority}`;
const dbPath = process.env.CHRONOMAP_EDITOR_DB ?? ".chronomap/editor.sqlite";
if (dbPath !== ":memory:")
  mkdirSync(dirname(resolve(dbPath)), { recursive: true });
const root = fileURLToPath(new URL("../../", import.meta.url));
const catalog = openCatalog(dbPath, () => readContentFromDisk(root));
const assets = {
  "/": ["index.html", "text/html"],
  "/editor.js": ["editor.js", "text/javascript"],
  "/editor.css": ["editor.css", "text/css"],
  "/review.js": ["review.js", "text/javascript"],
} as const;
const snapshotInput = z.strictObject({
  revision: z.number().int().nonnegative(),
  content: z.unknown(),
});
const maxBytes = 2 * 1024 * 1024;

const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  function json(code: number, value: unknown) {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(value));
  }
  if (req.headers.host !== authority)
    return json(403, { error: "仅接受本地编辑台地址" });
  const path = req.url ?? "";
  if (req.method === "GET") {
    if (path === "/api/catalog") return json(200, catalog.read());
    if (path === "/api/contributions") return json(200, catalog.inbox.list());
    if (path === "/api/export") {
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="chronomap-content.json"',
      );
      return json(200, catalog.read().content);
    }
    if (Object.hasOwn(assets, path)) {
      const [file, type] = assets[path as keyof typeof assets];
      res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
      return res.end(readFileSync(new URL(file, import.meta.url)));
    }
  }
  const isSave = req.method === "PUT" && path === "/api/catalog";
  const isImport = req.method === "POST" && path === "/api/contributions";
  const review =
    req.method === "PUT"
      ? /^\/api\/contributions\/([a-f0-9-]+)$/.exec(path)
      : null;
  if (!isSave && !isImport && !review) {
    return json(404, { error: "找不到请求的页面" });
  }
  if (
    req.headers.origin !== origin ||
    req.headers["content-type"]?.split(";")[0] !== "application/json"
  ) {
    return json(403, { error: "编辑请求须来自同一编辑台" });
  }

  try {
    let bytes = 0;
    const chunks: Buffer[] = [];
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        res.setHeader("Connection", "close");
        return json(413, { error: "内容超过 2 MB" });
      }
      chunks.push(chunk);
    }
    const payload: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (isImport) {
      const contribution = contributionSchema.parse(payload);
      if (
        !catalog
          .read()
          .content.places.some(({ id }) => id === contribution.placeId)
      ) {
        return json(400, { error: "当前档案中找不到对应地点" });
      }
      return catalog.inbox.add(contribution)
        ? json(201, { id: contribution.id })
        : json(409, { error: "这份投稿已经导入" });
    }
    if (review) {
      const id = z.uuidv4().parse(review[1]);
      const result = catalog.inbox.decide(id, decisionSchema.parse(payload));
      if (result === "missing") return json(404, { error: "找不到投稿" });
      if (result === "conflict")
        return json(409, { error: "投稿状态已变化，请重新加载后核对" });
      return json(200, { id });
    }
    const { revision, content } = snapshotInput.parse(payload);
    const next = catalog.save(revision, content as RawContent);
    if (next === null)
      return json(409, {
        error: "其他窗口已经保存。请复制本次修改后重新加载。",
      });
    return json(200, { revision: next });
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues
            .map((issue) => `${issue.path.join(".")}：${issue.message}`)
            .join("\n")
        : error instanceof Error
          ? error.message
          : "保存失败";
    return json(400, { error: message });
  }
});

server.on("close", () => catalog.close());
server.listen(port, host, () => console.log(`ChronoMap 编辑台 ${origin}`));
