import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import path from "path"

function deploymentBase(mode: string) {
  const base = loadEnv(mode, process.cwd(), "VITE_").VITE_BASE_URL?.trim() || "/"
  if (!/^\/(?:[\w.-]+\/)*[\w.-]*$/.test(base) || base.split("/").some((part) => part === "." || part === "..")) {
    throw new Error("VITE_BASE_URL must be a site path such as / or /monitor/")
  }
  return base.endsWith("/") ? base : base + "/"
}

export default defineConfig(({ mode }) => ({
  base: deploymentBase(mode),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    rollupOptions: {
      output: {
        manualChunks(id) {
          const isReactPackage = ["react", "react-dom", "react-router"].some((name) =>
            id.includes(`/node_modules/${name}/`),
          )
          if (isReactPackage) {
            return "react"
          }
          if (id.includes("/node_modules/recharts/")) {
            return "recharts"
          }
          if (id.includes("/node_modules/d3-geo/")) {
            return "d3-geo"
          }
        },
      },
    },
  },
}))
