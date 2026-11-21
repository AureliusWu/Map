import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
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
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "archive-data", test: /[\\/]content[\\/].*\.json$/ },
            ],
          },
        },
      },
    },
    server: {
      host: "127.0.0.1",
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
