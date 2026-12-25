// node run-gmc.mjs base|sim [from] [to] [concurrency]
import { spawn } from "node:child_process"; import fs from "node:fs";
const { SCENARIOS } = await import("../../gm-challenges/tools/scenarios.mjs");
const [mode, from = 0, to = 0, conc = 8] = process.argv.slice(2);
const OUT = new URL("../gen2", import.meta.url).pathname.slice(1).replaceAll("%20", " ");
const bases = [...new Set(SCENARIOS.map((s) => `${s.season}-${s.phase}`)), "random-a", "random-b", "random-c"];
const jobs = [];
for (let n = +from; n <= +to; n++) for (const b of bases) if (!fs.existsSync(mode === "base" ? `${OUT}/base/${b}.json` : `${OUT}/sims/${b}-${n}.json`)) jobs.push([b, n]);
console.log(jobs.length, "jobs"); const fails = [];
await Promise.all(Array.from({ length: +conc }, async () => { for (let j; (j = jobs.shift());) { const [b, n] = j; const [y, p] = b.startsWith("random") ? ["2026", "0"] : b.split("-");
 await new Promise((r) => { let log = ""; const c = spawn(process.execPath, ["node_modules/vitest/vitest.mjs", "--run", "-c", "vitest.gmc.config.ts", "--no-color"], { env: { ...process.env, OUT, BASE: b, N: n, YEARS: "10", SEASON: y, START_PHASE: p, GMC_MODE: mode } });
  c.stdout.on("data", (d) => (log += d)); c.stderr.on("data", (d) => (log += d)); c.on("exit", (code) => { if (code) { fails.push(b + "#" + n); fs.writeFileSync(`${OUT}/fail-${b}-${n}.log`, log); } r(); }); }); } }));
console.log("failed:", fails.join(" ") || "none");
