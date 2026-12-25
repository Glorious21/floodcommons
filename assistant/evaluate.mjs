// Starts the evaluation. Vite loads the same TypeScript the app uses.
import { createServer } from "vite";

const [set = "practice", model] = process.argv.slice(2);
const server = await createServer({ configFile: false, appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null }, logLevel: "error" });
try {
  const { run } = await server.ssrLoadModule("/assistant/run-evaluation.ts");
  await run(set, model);
} catch (error) {
  console.error(error.cause?.code === "ECONNREFUSED" ? "Ollama is not running on this computer." : error);
  process.exitCode = 1;
} finally {
  await server.close();
}
