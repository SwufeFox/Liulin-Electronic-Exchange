import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig(({ command }) => ({
  define: {
    __WORKER_GUARD_LOCAL_DEV__: JSON.stringify(command === "serve"),
  },
  resolve: {
    alias: [
      {
        find: /^(@\/lib\/db|\.\.\/lib\/db|\.\/db)$/,
        replacement: fileURLToPath(
          new URL("./src/lib/db.cloudflare.ts", import.meta.url),
        ),
      },
      {
        find: "@/lib/runtime-env",
        replacement: fileURLToPath(
          new URL("./src/lib/runtime-env.cloudflare.ts", import.meta.url),
        ),
      },
      {
        find: "@/server/mail",
        replacement: fileURLToPath(
          new URL("./src/server/mail.cloudflare.ts", import.meta.url),
        ),
      },
      {
        find: "@/lib/object-storage",
        replacement: fileURLToPath(
          new URL("./src/lib/object-storage.cloudflare.ts", import.meta.url),
        ),
      },
    ],
  },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
}));
