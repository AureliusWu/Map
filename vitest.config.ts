import { mergeConfig } from "vite";
import { defineConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default defineConfig((env) =>
  mergeConfig(
    viteConfig(env),
    defineConfig({
      test: {
        include: ["tests/**/*.test.{ts,tsx}"],
        environment: "jsdom",
        setupFiles: ["tests/setup.ts"],
        maxWorkers: 2,
      },
    }),
  ),
);
