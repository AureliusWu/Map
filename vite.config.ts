import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import { checkMapBuild } from "./scripts/pages-map.ts";
import { cityDirectories, readCityPackage } from "./scripts/content-io.ts";
import { createResearchData, researchDataPath } from "./src/data/research.ts";

export default defineConfig(({ mode }) => {
  const root = process.cwd();
  // Vite also injects VITE_* into transformed modules on the dev server.
  checkMapBuild(loadEnv(mode, root, "VITE_"));
  const { directory, publicDir } = cityDirectories(root);
  const archiveDirectory = directory.replaceAll("\\", "/") + "/";
  const cityId = readCityPackage(root).city.id;
  const downloads = [
    {
      path: `/data/${cityId}.json`,
      data: (archive: ReturnType<typeof readCityPackage>) => archive,
    },
    {
      path: researchDataPath(cityId),
      data: ({ city, content }: ReturnType<typeof readCityPackage>) =>
        createResearchData(city, content),
    },
  ];
  const { AMAP_JS_SECURITY_CODE: secret } = loadEnv(
    mode,
    process.cwd(),
    "AMAP_",
  );

  function signedPath(path: string) {
    const url = new URL(path, "https://restapi.amap.com");
    url.searchParams.set("jscode", secret ?? "");
    return url.pathname.replace(/^\/_AMapService(?=\/)/, "") + url.search;
  }

  return {
    base: process.env.CHRONOMAP_BASE || "/",
    publicDir,
    resolve: { alias: { "@city-data": directory } },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "chronomap-data-downloads",
        generateBundle() {
          const archive = readCityPackage(root);
          for (const { path, data } of downloads) {
            this.emitFile({
              type: "asset",
              fileName: path.slice(1),
              source: JSON.stringify(data(archive), null, 2) + "\n",
            });
          }
        },
        configureServer(server) {
          for (const { path, data } of downloads) {
            server.middlewares.use(path, (_request, response) => {
              response.setHeader(
                "Content-Type",
                "application/json; charset=utf-8",
              );
              response.end(
                JSON.stringify(data(readCityPackage(root)), null, 2) + "\n",
              );
            });
          }
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "archive-data",
                test: (moduleId) =>
                  moduleId.startsWith(archiveDirectory) &&
                  moduleId.endsWith(".json"),
              },
            ],
          },
        },
      },
    },
    server: {
      host: "127.0.0.1",
      fs: { allow: [searchForWorkspaceRoot(root), directory] },
      proxy: secret
        ? {
            "^/_AMapService/v4/map/styles(?:[?]|$)": {
              target: "https://webapi.amap.com",
              changeOrigin: true,
              rewrite: signedPath,
            },
            "^/_AMapService/": {
              target: "https://restapi.amap.com",
              changeOrigin: true,
              rewrite: signedPath,
            },
          }
        : {},
    },
  };
});
