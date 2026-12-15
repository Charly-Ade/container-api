import { defineConfig } from "vite";
// Default Vite output names are content-hashed: assets/index-<hash>.js
export default defineConfig({ build: { outDir: "dist", emptyOutDir: true } });
