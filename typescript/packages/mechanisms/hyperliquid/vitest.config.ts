import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  test: {
    env: loadEnv(mode, process.cwd(), ""),
    exclude: ["**/node_modules/**", "**/dist/**", "**/test/integrations/**"],
  },
  plugins: [tsconfigPaths({ projects: ["."] })],
}));
