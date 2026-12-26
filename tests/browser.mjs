// Shared setup for the browser checks. Playwright comes from the game's checkout next door, or PLAYWRIGHT=path.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { serve } from "./serve.mjs";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT ?? resolve(import.meta.dirname, "../../bbgm-src/zengm/node_modules/playwright/index.mjs")));
export const fixture = (name) => resolve(import.meta.dirname, "fixtures/exports", name);
export const run = async (opts, fn) => {
	const site = await serve(opts), browser = await chromium.launch(), problems = [];
	const open = async (size = { width: 1280, height: 850 }, more = {}) => {
		const context = await browser.newContext({ viewport: size, acceptDownloads: true, ...more });
		const page = await context.newPage();
		page.setDefaultTimeout(15_000);
		page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(`console: ${m.text()}`));
		page.on("pageerror", (e) => problems.push(`error: ${e.message}`));
		page.on("request", (r) => !r.url().startsWith(site.url) && !r.url().startsWith("https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/") && !/^(blob|data):/.test(r.url()) && problems.push(`outside request: ${r.url()}`));
		await page.goto(site.url);
		await page.locator("h1").waitFor();
		return page;
	};
	try {
		await fn({ open, url: site.url, problems });
		if (problems.length) throw new Error(problems.join("\n"));
		console.log("ok");
	} catch (e) {
		console.error(e);
		process.exitCode = 1;
	} finally {
		await browser.close();
		site.close();
	}
};
export const go = async (page, hash) => {
	await page.evaluate((x) => (location.hash = x), hash);
	await page.waitForTimeout(150);
};
export const upload = async (page, file, { name, practice } = {}) => {
	await page.locator("#league-file").setInputFiles(fixture(file));
	if (name) await page.getByLabel("Leaderboard name").fill(name);
	if (practice || name) await page.getByRole("button", { name: practice ? "Get recap" : "Save official score" }).click();
};
// What a Copy button puts on the clipboard
export const copied = async (page, button) => {
	await page.evaluate(() => {
		window.__copied = null;
		Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => (window.__copied = t) } });
	});
	await page.getByRole("button", { name: button }).click();
	return (await page.waitForFunction(() => window.__copied)).jsonValue();
};
export const seedFriend = async (open, file, name) => {
	const p = await open();
	await upload(p, file, { name });
	await p.locator(".result .bigscore").waitFor();
	const link = await copied(p, "Copy link to compare");
	await p.context().close();
	return link.split("compare: ").at(-1);
};


// Give two GMs a second matchup, with their season lines reversed.
export const splitSeries = (page) => page.evaluate(async () => {
	const { store, find, context } = await import("./site.js");
	const first = find("fix-luka"), second = find("fix-brooklyn");
	const rows = store.leaderboard(first).rows;
	const ann = rows.find(r => r.isMe), bob = rows.find(r => r.name === "Bob");
	store.saveOfficial(second, bob);
	store.importBundle(store.bundle(second, [{...bob, cid:second.id, run:ann.run}]), context());
});



// Extend a two-GM split series with a tie, an unopposed score and a locked challenge.
export const fiveGMs = (page) => page.evaluate(async () => {
	const { store, find, context } = await import("./site.js");
	const add = (id, pid, name) => {
		const c = find(id);
		const rec = { ...store.mine("fix-luka"), cid: id, pid, name };
		store.importBundle(store.bundle(c, [rec]), context());
	};
	add("fix-luka", "p123456789abc", "Sam");
	add("fix-decision", "p123456789abd", "Casey");
	add("fix-decision", "p123456789abe", "Jo");
	store.saveOfficial(find("fix-fox"), { ...store.mine("fix-luka"), run: { ...store.mine("fix-luka").run, seasons: store.mine("fix-luka").run.seasons.slice(0, 3) } });
});

// Intercept the popup before contacting the game and inspect its actual fragment.
export const playCustom = async (page, selector) => {
	const ctx = page.context();
	await ctx.route("https://play.basketball-gm.com/**", route => route.fulfill({ contentType: "text/html", body: "<title>Game</title>" }));
	const pending = ctx.waitForEvent("page", {timeout:10000});
	await page.locator(selector).click();
	const tab = await pending;
	await tab.waitForURL(/^https:\/\/play\.basketball-gm\.com\/new_league#url=/, {timeout:10000});
	const data = decodeURIComponent(tab.url().split("#url=")[1]);
	await tab.close();
	if (!data.startsWith("data:application/gzip;base64,")) throw Error("Missing gzip data URL");
	return Buffer.from(data.split(",")[1], "base64");
};
