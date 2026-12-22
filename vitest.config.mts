import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Reading whole plans takes a while on a busy computer
  test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000 },
});
