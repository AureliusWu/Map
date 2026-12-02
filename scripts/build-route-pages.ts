import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readCityPackage } from "./content-io.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const {
  city,
  content: { places, stories },
} = readCityPackage(root);
const index = readFileSync(
  new URL("../dist/index.html", import.meta.url),
  "utf8",
);
const base = process.env.CHRONOMAP_BASE || "/";
const routes = [
  {
    path: "",
    title: `${city.name}城市档案`,
    description: `查阅${city.name}的地点档案、历史时间线与来源。`,
  },
  {
    path: "about",
    title: "关于与资料政策",
    description: "了解时光地图的资料来源、年代与媒体政策。",
  },
  {
    path: "images",
    title: `${city.name}影像馆`,
    description: `按年代和地点查阅${city.name}的授权照片与馆藏影像。`,
  },
  {
    path: "research",
    title: `${city.name}史料研究`,
    description: `查询${city.name}的地点、事件、影像与来源，查看档案间已核验的关联。`,
  },
  {
    path: "stories",
    title: `${city.name}专题`,
    description: `沿主题阅读${city.name}的建筑、街道与史料。`,
  },
  ...places.map((place) => ({
    path: `place/${place.slug}`,
    title: place.name,
    description: place.summary,
  })),
  ...stories.map((story) => ({
    path: `stories/${story.slug}`,
    title: story.title,
    description: story.summary,
  })),
];

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

for (const { path, title, description } of routes) {
  const pageTitle = escapeHtml(
    path ? `${title} · 时光地图` : `时光地图 · ${title}`,
  );
  const summary = escapeHtml(description);
  const html = index
    .replace(/<title>[^<]*<\/title>/, () => `<title>${pageTitle}</title>`)
    .replace(
      /<meta\s+name="description"[^>]*>/,
      () => `<meta name="description" content="${summary}" />`,
    )
    .replace(
      /<meta\s+property="og:title"[^>]*>/,
      () => `<meta property="og:title" content="${pageTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"[^>]*>/,
      () => `<meta property="og:description" content="${summary}" />`,
    )
    .replace(
      '<div id="root"></div>',
      () =>
        `<div id="root"></div><noscript><main><h1>${escapeHtml(title)}</h1><p>${summary}</p><a href="${escapeHtml(base)}">返回地点档案</a></main></noscript>`,
    );
  const output = fileURLToPath(
    new URL(`../dist/${path || "index"}.html`, import.meta.url),
  );
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, html);
  if (path && base !== "/") {
    const directoryIndex = fileURLToPath(
      new URL(`../dist/${path}/index.html`, import.meta.url),
    );
    mkdirSync(dirname(directoryIndex), { recursive: true });
    writeFileSync(directoryIndex, html);
  }
}

if (base !== "/") {
  writeFileSync(new URL("../dist/404.html", import.meta.url), index);
}

console.log(`Generated metadata for ${routes.length} archive routes.`);
