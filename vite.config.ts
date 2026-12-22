import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { localCustomer } from "./tooling/localCustomer";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  // Only server-specific settings; keys never use VITE_ or go in define().
  if (command === "serve") {
    const env = loadEnv(mode, __dirname, ["GEMINI_", "GROQ_", "CUSTOMER_", "UPSTASH_REDIS_REST_"]);
    for (const [key, val] of Object.entries(env)) if (process.env[key] === undefined) process.env[key] = val;
  }
  return {
    plugins: [localCustomer(), react(), tailwindcss(), viteSingleFile()],
    resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  };
});
