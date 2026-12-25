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
		page.on("request", (r) => !r.url().startsWith(site.url) && !/^(blob|data):/.test(r.url()) && problems.push(`outside request: ${r.url()}`));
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
	if (practice || name) await page.getByRole("button", { name: practice ? "Save as practice" : "Save official score" }).click();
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
	const link = await copied(p, "Share result");
	await p.context().close();
	return link;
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
