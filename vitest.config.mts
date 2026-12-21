import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // `import "server-only"` is resolved by Next.js's own compiler (it
      // ships the package internally). Vitest runs outside Next, so point
      // it at the same no-op module Next uses for server code.
      "server-only": fileURLToPath(
        new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url)
      ),
    },
  },
});
