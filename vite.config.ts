import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { PI_CSP } from "./src/pi/headers.ts";

const piHeaders = {
  "Content-Security-Policy": PI_CSP,
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    headers: piHeaders,
  },
  preview: {
    host: true,
    port: 4173,
    headers: piHeaders,
  },
  build: {
    target: "es2022",
    sourcemap: false,
  },
});
