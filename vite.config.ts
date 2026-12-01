import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import { cityDirectories, readCityPackage } from "./scripts/content-io.ts";

export default defineConfig(({ mode }) => {
  const root = process.cwd();
  const { directory, publicDir } = cityDirectories(root);
  const archiveDirectory = directory.replaceAll("\\", "/") + "/";
  const fileName = `data/${readCityPackage(root).city.id}.json`;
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
    publicDir,
    resolve: { alias: { "@city-data": directory } },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "chronomap-city-download",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName,
            source: JSON.stringify(readCityPackage(root), null, 2) + "\n",
          });
        },
        configureServer(server) {
          server.middlewares.use(`/${fileName}`, (_request, response) => {
            response.setHeader(
              "Content-Type",
              "application/json; charset=utf-8",
            );
            response.end(JSON.stringify(readCityPackage(root), null, 2) + "\n");
          });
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
