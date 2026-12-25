// node tests/flow.mjs   Plays through the whole site with made-up exports.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { copied, fixture, go, run, seedFriend, upload } from "./browser.mjs";

await run({}, async ({ open, url }) => {
	const bobLink = await seedFriend(open, "fix-luka", "bad.json", "Bob");
	const page = await open();
	const main = () => page.locator("main").innerText();

	// home
	assert.equal(await page.locator(".card").count(), 6);
	await page.getByRole("button", { name: "Classics" }).click();
	assert.equal(await page.locator(".card").count(), 2);
	await page.getByRole("button", { name: "All", exact: true }).click();
	await page.getByLabel("Search challenges").fill("dallas 2025");
	assert.equal(await page.locator(".card").count(), 1);
	await page.locator(".card").click();
	const href = await page.getByRole("link", { name: "Open in Basketball GM" }).getAttribute("href");
	assert.equal(href, `https://play.basketball-gm.com/new_league#url=${encodeURIComponent(`${url}leagues/fix-luka.json.gz`)}`);

	// a friend's link hides the score
	await page.goto(bobLink);
	await page.getByText("Bob has finished this challenge").waitFor();
	const bobScore = await page.evaluate(async () => {
		const [{ store, find }, { scored }] = await Promise.all([import("./site.js"), import("./store.js")]);
		const s = JSON.parse(localStorage["gm-challenges"]), r = Object.values(s.results["fix-luka"])[0];
		window.__bob = r.pid;
		return scored(r, find("fix-luka")).total.toFixed(1);
	});
	const bob = await page.evaluate(() => window.__bob);
	assert.ok(!(await main()).includes(bobScore), "score leaked on the challenge page");
	for (const h of [`#/result/fix-luka/${bob}`, `#/compare/fix-luka/${bob}/${bob}`]) {
		await go(page, h);
		assert.match(await main(), /Scores stay hidden/);
		assert.ok(!(await main()).includes(bobScore));
	}

	// uploads that don't count
	await upload(page, "fix-luka", "good.json");
	await page.getByText("Enter a name.").waitFor();
	await upload(page, "fix-luka", "notleague.json", { name: "Ann" });
	await page.getByText("isn't a Basketball GM league file").waitFor();
	await upload(page, "fix-luka", "wrongteam.json");
	await page.getByText("You need to be running Dallas Mavericks").waitFor();
	assert.equal(await page.getByRole("button", { name: "Save it as practice" }).count(), 0);
	await upload(page, "fix-luka", "god.json");
	await page.getByText("God Mode was used").waitFor();
	await upload(page, "fix-luka", "progress.json");
	await page.getByText("So far: 2 of 5 seasons").waitFor();
	assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage["gm-challenges"]).results["fix-luka"]).length), 1, "nothing saved yet");
	await upload(page, "fix-luka", "fired.json", { practice: true });
	await page.getByRole("heading", { name: "Practice run" }).waitFor();
	assert.equal(await page.getByRole("button", { name: "Share result" }).count(), 0);
	await go(page, "#/challenge/fix-luka");
	assert.ok(!(await main()).includes(bobScore), "practice must not unlock scores");

	// official, gzipped, dropped rather than picked
	const bytes = [...readFileSync(fixture("good.json.gz"))];
	const dt = await page.evaluateHandle((b) => {
		const d = new DataTransfer();
		d.items.add(new File([new Uint8Array(b)], "x.json.gz"));
		return d;
	}, bytes);
	await page.locator(".drop").dispatchEvent("drop", { dataTransfer: dt });
	await page.getByRole("heading", { name: "Ann" }).waitFor();
	const annLink = await copied(page, "Share result");
	const dl = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download image" }).click();
	assert.equal((await dl).suggestedFilename(), "life-after-luka-ann.png");
	await page.getByRole("button", { name: "Compare" }).click();
	await page.getByRole("heading", { name: "Side by side" }).waitFor();
	assert.ok((await main()).includes(bobScore));
	await go(page, "#/challenge/fix-luka");
	await page.getByText("anything you upload now is practice").waitFor();
	assert.equal(await page.getByRole("radio").count(), 0);
	assert.equal(await page.locator(".ranks tbody tr").count(), 2);
	const board = await copied(page, "Share leaderboard");
	await upload(page, "fix-luka", "bad.json");
	await page.getByRole("heading", { name: "Practice run" }).waitFor();

	// the leaderboard link merges, twice is harmless, order doesn't matter
	const cat = await open();
	for (const l of [annLink, board, board, bobLink]) {
		await cat.goto(l);
		await cat.locator(".notice").waitFor();
	}
	assert.deepEqual(await cat.locator(".names li").allInnerTexts().then((x) => x.map((t) => t.split("\n")[0])), ["Ann", "Bob"]);

	// custom challenge, with hostile text
	await go(page, "#/make");
	await page.getByLabel("Starting point").selectOption("fix-2011");
	await page.getByLabel("Team", { exact: true }).selectOption({ label: "Denver Nuggets" });
	await page.getByRole("button", { name: "3", exact: true }).click();
	await page.getByLabel("Difficulty").selectOption("Hard");
	await page.getByLabel("No trades").check();
	await page.getByLabel("Title (optional)").fill('<img src=x onerror="window.pwned=1">');
	await page.getByLabel("Story (optional)").fill("<script>window.pwned=1</script>");
	await page.getByLabel("Deadline (optional)").fill("2027-03-01");
	await page.getByRole("button", { name: "Create challenge" }).click();
	await page.locator(".challenge h1").waitFor();
	const link = await copied(page, "Copy challenge link");
	assert.equal(link, page.url());
	await cat.goto(link);
	await cat.locator(".challenge h1").waitFor();
	assert.equal(await cat.locator("h1").innerText(), '<img src=x onerror="window.pwned=1">');
	assert.equal(await cat.evaluate(() => window.pwned), undefined);
	const file = cat.waitForEvent("download");
	await cat.getByRole("button", { name: "Download league file" }).click();
	const ga = JSON.parse(gunzipSync(readFileSync(await (await file).path()))).gameAttributes;
	assert.deepEqual([ga.userTid, ga.difficulty, ga.challengeNoTrades, ga.gmcId.startsWith("c-")], [7, 0.25, true, true]);
	assert.equal(ga.gmcId, await page.evaluate(() => Object.keys(JSON.parse(localStorage["gm-challenges"]).customs)[0]));

	// broken links, then backup
	for (const h of ["#/r/abc", "#/custom/abc", "#/r/", "#/nope", "#/challenge/constructor", "#/result/a/b"]) {
		await go(cat, h);
		assert.ok(await cat.getByRole("link", { name: "All challenges" }).count(), h);
	}
	await go(page, "#/you");
	const code = await copied(page, "Copy backup code");
	await go(cat, "#/you");
	await cat.getByLabel(/Have a code/).fill(code);
	await cat.getByRole("button", { name: "Restore" }).click();
	await cat.getByRole("link", { name: "Ann" }).waitFor();
	await go(cat, "#/challenge/fix-luka");
	assert.equal(await cat.locator(".ranks tbody tr").count(), 2);
	await go(cat, "#/you");
	await cat.getByLabel("Your name").fill("Annie");
	await cat.getByRole("button", { name: "Save" }).click();
	await go(cat, "#/challenge/fix-luka");
	assert.match(await cat.locator(".ranks .me").innerText(), /Annie/);

	// keyboard
	await go(page, "#/");
	await page.reload();
	await page.locator(".card").first().waitFor();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	assert.equal(await page.evaluate(() => document.activeElement.id), "main");
});
