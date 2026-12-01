import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  webp: "image/webp",
  avif: "image/avif",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

createServer(async (request, response) => {
  const method = request.method;
  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  const path = (request.url ?? "/").split(/[?#]/, 1)[0];
  const isAsset = /^\/(?:assets|media|data)\//.test(path);
  if (
    isAsset &&
    !/^\/(?:assets|media|data)\/(?:[\w-]+\/)*[\w-]+\.[a-z]+$/.test(path)
  ) {
    response.writeHead(404).end();
    return;
  }

  try {
    const route =
      /^\/(?:about|images|research|stories)(?:\/[a-z0-9-]+)?\/?$|^\/place\/[a-z0-9-]+\/?$/.test(
        path,
      );
    let file = isAsset
      ? `../dist${path}`
      : route
        ? `../dist${path.replace(/\/$/, "")}.html`
        : "../dist/index.html";
    let content;
    try {
      content = await readFile(new URL(file, import.meta.url));
    } catch (error) {
      if (!route || error?.code !== "ENOENT") throw error;
      file = "../dist/index.html";
      content = await readFile(new URL(file, import.meta.url));
    }
    const ext = file.split(".").at(-1);
    response.writeHead(200, {
      "Content-Type": types[ext] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(method === "HEAD" ? undefined : content);
  } catch (error) {
    response.writeHead(error?.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(4174, "127.0.0.1", () => {
  console.log("ChronoMap 预览 · http://127.0.0.1:4174");
});
