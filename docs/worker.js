import { DEFAULT_RULES, gzipLeague, prepareLeague, readLeagueFile } from "./lib/league.js";
import { analyze } from "./analyze.js";

self.onmessage = async ({ data: { job, file, url, challenge } }) => {
	const status = (text) => self.postMessage({ status: text });
	try {
		let result;
		if (job === "analyze") {
			status("Reading the file. Big leagues can take a minute.");
			const data = await readLeagueFile(file);
			status("Checking the run and adding up the score.");
			result = analyze(data, challenge);
		} else {
			status("Getting the league.");
			const res = await fetch(url);
			if (!res.ok) throw new Error("The league file couldn't be downloaded. Try again in a minute.");
			const data = await readLeagueFile(await res.blob());
			status("Setting up your team and rules.");
			result = await gzipLeague(prepareLeague(data, { id: challenge.id, tid: challenge.tid, rules: { ...DEFAULT_RULES, ...challenge.rules } }));
		}
		self.postMessage({ result });
	} catch (error) {
		self.postMessage({ error: error instanceof TypeError || error instanceof RangeError ? "That file couldn't be read. Export it again with the default boxes checked, then retry." : error.message });
	}
};
