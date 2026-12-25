import { attr, extractRun, extractTrades, verifyRun, verifyStart } from "./lib/league.js";

// Everything the site needs from an export, so the big file can be thrown away.
export const analyze = (data, challenge, startLeague) => {
	const ga = data.gameAttributes;
	const checks = verifyRun(data, challenge);
	const errors = checks.errors.map((text) => text.startsWith("The export is missing team history.")
		? "Export the league again with team history included." : text);
	const warnings = checks.warnings.map((text) => text.startsWith("You played past")
		? "The Future score uses the roster you exported after the last season." : text);
	const start = startLeague && verifyStart(data, startLeague); // { checked, matched, ok }
	if (start && !start.ok) errors.push(`Only ${start.matched} of ${start.checked} players match the starting league, so this run didn't begin from the shared save.`);
	// Broken rules still make a readable practice run. The wrong team or league doesn't.
	const usable = attr(ga, "userTid") === challenge.tid && ga.startingSeason === challenge.startingSeason &&
		(ga.gmcId === undefined || ga.gmcId === challenge.id) && !!data.teams?.some((t) => t.seasons?.length);
	if (!usable) return { errors, warnings, usable: false };
	const run = extractRun(data, challenge);
	return { errors, warnings, usable, start, final: run.complete || run.fired, run, trades: extractTrades(data, challenge) };
};
