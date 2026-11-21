import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateContent } from "../src/data/validate.ts";
import { readContentFromDisk } from "./content-io.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const { places, stories } = validateContent(readContentFromDisk(root));
const index = readFileSync(
  new URL("../dist/index.html", import.meta.url),
  "utf8",
);
const routes = [
  {
    path: "about",
    title: "关于与资料政策",
    description: "了解时光地图的资料来源、年代与媒体政策。",
  },
  {
    path: "stories",
    title: "汉口专题",
    description: "沿主题阅读汉口的建筑、街道与可追溯史料。",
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
  const pageTitle = escapeHtml(`${title} · 时光地图`);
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
        `<div id="root"></div><noscript><main><h1>${escapeHtml(title)}</h1><p>${summary}</p><a href="/">返回地点档案</a></main></noscript>`,
    );
  const output = fileURLToPath(
    new URL(`../dist/${path}.html`, import.meta.url),
  );
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, html);
}

console.log(`Generated metadata for ${routes.length} private preview routes.`);
