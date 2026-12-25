import { defineConfig } from "vitest/config";
import { jsonUrlsDefine } from "./tools/lib/jsonUrls.ts";
import { sportFunctions } from "./tools/lib/rolldownPlugins/sportFunctions.ts";
export default defineConfig({
	define: { __NODE_ENV: '"test"', __SPORT: '"basketball"', ...jsonUrlsDefine() },
	plugins: [{ ...sportFunctions("production", "basketball"), enforce: "pre" } as any],
	test: { include: ["src/gmc/*.gen.ts"], setupFiles: ["fake-indexeddb/auto", "./src/test/setup.ts", "./src/worker/index.ts"], testTimeout: 3e6, hookTimeout: 3e6 },
});
