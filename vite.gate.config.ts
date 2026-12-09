import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// go.jaxsonsprinkles.dev: the gated guide page and its admin, served by Cloudflare Pages.
export default defineConfig({
  root: resolve(import.meta.dirname, "gate"),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  build: {
    outDir: resolve(import.meta.dirname, "dist-gate"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, "gate/index.html"),
        admin: resolve(import.meta.dirname, "gate/admin.html"),
      },
    },
  },
});
