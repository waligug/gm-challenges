// node tools/lock-bases.mjs <from gen dir> <to gen dir> <game data dir>. Writes base leagues with player growth locked, ready to simulate.
import fs from "node:fs"; import { loadCareers, lockGrowth } from "./growth.mjs";
const [from, to, data] = process.argv.slice(2), careers = loadCareers(data);
for (const f of fs.readdirSync(`${from}/base`)) { if (f.startsWith("random")) continue; const d = JSON.parse(fs.readFileSync(`${from}/base/${f}`, "utf8")); lockGrowth(d, careers); fs.writeFileSync(`${to}/base/${f}`, JSON.stringify(d)); }
