import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

interface HeaderEntry {
  key: string
  value: string
}

interface VercelHeaders {
  headers: Array<{
    source: string
    headers: HeaderEntry[]
  }>
}

const vercelHeaders = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8")) as VercelHeaders
const allHeaders = Object.fromEntries(vercelHeaders.headers[0].headers.map((header) => [header.key, header.value]))
const csp = allHeaders["Content-Security-Policy"].replace("; frame-ancestors 'none'", "")

function cspMetaPlugin(): Plugin {
  return {
    name: "highway-90s-csp-meta",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp.replaceAll('"', "&quot;")}">`)
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), cspMetaPlugin()],
  define: {
    __H90_E2E__: mode === "e2e" || mode === "e2e-hidden" ? "true" : "false",
    __H90_RADIO_HIDDEN__: mode === "e2e-hidden" ? "true" : "false",
  },
  build: {
    outDir: mode === "e2e-hidden" ? "dist-e2e-hidden" : mode === "e2e" ? "dist-e2e" : "dist",
  },
  preview: {
    headers: allHeaders,
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
}))
