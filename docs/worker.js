import { DEFAULT_RULES, gzipLeague, prepareLeague, readLeagueFile, stampOf } from "./lib/league.js";
import { analyze } from "./analyze.js";

// "open" reads a file and says which challenge it belongs to; "score" then scores that same file.
let opened;
const getLeague = async (url) => {
	const res = await fetch(url);
	if (!res.ok) throw new Error("The league file couldn't be downloaded. Try again in a minute.");
	return readLeagueFile(await res.blob());
};

self.onmessage = async ({ data: { job, file, url, challenge, def } }) => {
	const status = (text) => self.postMessage({ status: text });
	try {
		let result;
		if (job === "open") {
			status("Reading your league.");
			opened = await readLeagueFile(file);
			if (!Number.isInteger(opened.gameAttributes?.season) || !Array.isArray(opened.teams) || !opened.teams.some((team) => Number.isInteger(team?.tid))) throw new TypeError();
			result = stampOf(opened);
		} else if (job === "score") {
			// url: the starting league file for this challenge
			status("Checking it against the starting league.");
			result = analyze(opened, challenge, await getLeague(url));
		} else if (job === "roster") {
			const { players, gameAttributes } = await getLeague(url);
			result = players.filter((p) => p.tid === challenge.tid).map((p) => ({
				name: p.firstName + " " + p.lastName, age: gameAttributes.season - p.born.year, ovr: p.ratings.at(-1).ovr,
			})).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
		} else {
			status("Getting the league.");
			const data = await getLeague(url);
			status("Setting up your team and rules.");
			result = await gzipLeague(prepareLeague(data, { id: challenge.id, tid: challenge.tid, rules: { ...DEFAULT_RULES, ...challenge.rules }, def }));
		}
		self.postMessage({ result });
	} catch (error) {
		if (job === "open") {
			self.postMessage({ error: "That isn't a Basketball GM league file. Use Tools > Export League in the game." });
			return;
		}
		self.postMessage({ error: error instanceof TypeError || error instanceof RangeError ? "That file couldn't be read. Export it again with the default boxes checked, then retry." : error.message });
	}
};
