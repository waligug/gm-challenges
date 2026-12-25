// node tests/real.mjs   The real docs/data and docs/leagues: every challenge opens, and a custom league builds.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { go, run } from "./browser.mjs";

await run({ real: true }, async ({ open, url }) => {
	const page = await open({ width: 390, height: 844 });
	const list = await page.evaluate(() => fetch("data/scenarios.json").then((r) => r.json()));
	assert.equal(await page.locator(".card").count(), list.length);
	await page.screenshot({ path: `${import.meta.dirname}/shots/real-home-phone.png` });
	for (const c of list) {
		await go(page, `#/challenge/${c.id}`);
		assert.equal(await page.locator("h1").innerText(), c.title);
		const text = await page.locator("main").innerText();
		assert.ok(!/undefined|NaN|\[object/.test(text), c.id);
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${c.id} overflows`);
		assert.equal((await fetch(url + c.file, { method: "HEAD" })).status, 200, c.file);
	}
	// a fresh, unplayed real league, padded to 60 MB like a long save
	const fresh = JSON.parse(gunzipSync(readFileSync(new URL(`../docs/${list[0].file}`, import.meta.url))));
	fresh.padding = Array.from({ length: 600_000 }, (_, i) => ({ i, text: "x".repeat(80) }));
	const big = join(mkdtempSync(join(tmpdir(), "gmc-")), "big.json");
	writeFileSync(big, JSON.stringify(fresh));
	await go(page, `#/challenge/${list[0].id}`);
	await page.setViewportSize({ width: 1280, height: 850 });
	await page.screenshot({ path: `${import.meta.dirname}/shots/real-challenge-desktop.png`, fullPage: true });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByRole("radio", { name: /Practice/ }).check();
	const t = Date.now();
	await page.locator("#league-file").setInputFiles(big);
	await page.locator(".status.busy").waitFor();
	await page.getByText("No finished season yet").waitFor();
	console.log(`${Math.round(statSync(big).size / 1e6)} MB file read in ${Date.now() - t} ms`);
	rmSync(big);
	await go(page, "#/make");
	const bases = await page.locator("#base option").count();
	await page.getByRole("button", { name: "Create challenge" }).click();
	await page.locator(".challenge").waitFor();
	const file = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download league file" }).click();
	const d = JSON.parse(gunzipSync(readFileSync(await (await file).path())));
	assert.match(d.gameAttributes.gmcId, /^c-/);
	assert.ok(d.players.length > 300);
	console.log(`${list.length} challenges, ${bases} starting points`);
});
