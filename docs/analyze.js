import { attr, extractRun, extractTrades, verifyRun } from "./lib/league.js";

// Everything the site needs from an export, so the big file can be thrown away.
export const analyze = (data, challenge) => {
	const ga = data.gameAttributes;
	const { errors, warnings } = verifyRun(data, challenge);
	// Broken rules still make a readable practice run. The wrong team or league doesn't.
	const usable = attr(ga, "userTid") === challenge.tid && ga.startingSeason === challenge.startingSeason &&
		(ga.gmcId === undefined || ga.gmcId === challenge.id) && !!data.teams?.some((t) => t.seasons?.length);
	if (!usable) return { errors, warnings, usable: false };
	const run = extractRun(data, challenge);
	return { errors, warnings, usable, final: run.complete || run.fired, run, trades: extractTrades(data, challenge) };
};
