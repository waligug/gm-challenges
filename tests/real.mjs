// node tests/real.mjs   The real docs/data and docs/leagues: every challenge opens, and a custom league builds.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { go, playCustom, run } from "./browser.mjs";

await run({ real: true }, async ({ open, url }) => {
	const page = await open({ width: 390, height: 844 });
	await page.setViewportSize({width:1280,height:850});
	await page.locator(".teams .logo img").first().evaluate(i=>i.decode());
	await page.getByRole("button",{name:"Denver Nuggets",exact:true}).click();
	await page.getByText(/No challenge yet for the Denver Nuggets/).waitFor();
	await page.getByRole("link",{name:"Create one"}).click();
	await page.locator("#team").waitFor();
	assert.equal(await page.locator("#team option:checked").innerText(),"Denver Nuggets");
	await go(page,"#/");
	await page.setViewportSize({width:390,height:844});
	await page.getByLabel("Pick a team").selectOption("Dallas Mavericks");
	assert.equal(await page.locator(".entry:visible").count(),1);
	await page.getByRole("button",{name:"All",exact:true}).click();
	const list = await page.evaluate(() => fetch("data/scenarios.json").then((r) => r.json()));
	assert.deepEqual(await page.evaluate(async()=>{
		const {site,difficulty,parFor} = await import("./site.js");
		const sorted = site.scenarios.slice().sort((a,b)=>parFor(b)-parFor(a)).map(difficulty);
		return sorted;
	}), [...Array(13).fill("Easy"),...Array(14).fill("Medium"),...Array(13).fill("Hard")]);
	assert.equal(await page.locator(".home .steps li").count(),4);
	const logos = await page.evaluate(async () => {
		const { logoURL, badge } = await import("./art.js");
		const team = {logo:"https://a.espncdn.com.evil.invalid/i/teamlogos/nba/500/dal.png", abbrev:"DAL"};
		const node = badge({...team,logo:"https://a.espncdn.com/i/teamlogos/nba/500/dal.png"});
		const host = document.createElement("div");
		host.append(node);
		node.querySelector("img").dispatchEvent(new Event("error"));
		return [logoURL(team), !!badge(team).querySelector("svg"), !!host.querySelector("svg")];
	});
	assert.deepEqual(logos, [null,true,true]);
	const security = await page.evaluate(async () => {
		const { site } = await import("./site.js");
		const { byline, creditsView, photo } = await import("./photos.js");
		const c = site.scenarios[0], saved = site.photos;
		try {
			const p = { file: "photos/../file.jpg", license: "CC", credit: "<img onerror=alert(1)>", source: "javascript:alert(1)", licenseUrl: "https://example.org/", x: 999, y: -5 };
			site.photos = { [c.id]: p };
			const invalid = photo(c);
			p.file = "photos/example.jpg";
			const line = byline(c), sources = creditsView(c.id).body.querySelector(".sources");
			return [invalid, photo({...c,custom:true}), line.querySelectorAll("img").length, sources.querySelectorAll("a").length, sources.querySelector("a").href, line.textContent, photo(c).x, photo(c).y];
		} finally { site.photos = saved; }
	});
	assert.deepEqual(security, [null, null, 0, 1, "https://example.org/", "<img onerror=alert(1)> · CC", 100, 0]);
	assert.deepEqual(await page.evaluate(async()=>{
		const {site} = await import("./site.js");
		const {rosterPhoto} = await import("./photos.js");
		return ["luka-dal","luka-lal","giannis-mil","mj-chi","kat-nyk"].map(id=>!!rosterPhoto(site.scenarios.find(c=>c.id===id)));
	}),[false,true,false,false,true]);
	assert.equal(await page.locator(".front-story").count(),3);
	assert.equal(await page.locator(".ranks:visible").count(),0);
	await page.screenshot({ path: `${import.meta.dirname}/shots/real-home-phone.png` });
	assert.equal(await page.locator(".entry:visible").count(), 12);
	assert.match(await page.locator(".handoff:visible").innerText(), /Scroll to the bottom and press Create league/);
	for (const [term, text] of [["mavs","Life after Luka"],["doncic","Luka's Lakers"],["greek freak","Giannis"],["luka trade","Life after Luka"]]) {
		await page.getByLabel("Search challenges").fill(term);
		assert.ok((await page.locator(".headline").first().innerText()).includes(text),term);
	}
	await page.getByLabel("Search challenges").fill("Orlando");
	assert.match(await page.locator(".headline").first().innerText(), /Orlando/);
	await page.getByLabel("Search challenges").fill("");
	await page.getByRole("button", {name:"Show all 40"}).click();
	assert.equal(await page.locator(".entry:visible").count(), 36);
	assert.equal(await page.locator(".opener .story-photo > :is(.club-emblem,.news-photo):visible").count(),2);
	for (const c of list) {
		await go(page, `#/challenge/${c.id}`);
		assert.equal(await page.locator("h1").innerText(), c.title);
		assert.equal(await page.locator(".teamline span").first().innerText(),(c.firstSeason-1)+"-"+String(c.firstSeason).slice(-2)+" "+c.team);
		assert.equal(await page.getByText("What the computer scores running this team").count(),0);
		assert.equal(await page.getByText("Set by how the computer does with this team").count(),1);
		const play = page.locator(".play");
		assert.equal(await play.getAttribute("target"), "_blank");
		assert.equal(await play.getAttribute("href"), "https://play.basketball-gm.com/new_league#url=" + encodeURIComponent(url + c.file));
		const text = await page.locator("main").innerText();
		if(c.note) assert.ok(text.includes(c.note),c.id);
		assert.equal(await page.locator(".story .steps li").count(),4);
		assert.ok((await page.locator(".steps").innerText()).includes(String(c.firstSeason+c.seasons-1)));
		if (!["shaq-orl","lebron-phi"].includes(c.id)) assert.ok(await page.locator(".story .credit a").first().isVisible());
		assert.equal(await page.locator(".profile .uniform").count(),0);
		assert.equal(await page.locator(".challenge .level").count(),1);
		assert.doesNotMatch(text,/League rank/);
		assert.match(text,/Computer's average score: \d+\.\d out of 100/);
		assert.equal(await page.locator(".lineup-cards ol li").count(),3);
		if (["fox-sac","giannis-mia","kawhi-lac"].includes(c.id)) assert.equal(await page.locator(".story .portrait-img").count(),1);
		if (["lebron-phi","shaq-orl"].includes(c.id)) assert.equal(await page.locator(".cover .club-emblem").count(),1);
		assert.ok(!/undefined|NaN|\[object/.test(text), c.id);
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${c.id} overflows`);
		assert.equal((await fetch(url + c.file, { method: "HEAD" })).status, 200, c.file);
	}
	// a fresh, unplayed real league, padded to 60 MB like a long save
	const fresh = JSON.parse(gunzipSync(readFileSync(new URL(`../docs/${list[0].file}`, import.meta.url))));
	fresh.padding = Array.from({ length: 600_000 }, (_, i) => ({ i, text: "x".repeat(80) }));
	mkdirSync(join(import.meta.dirname,"shots"), {recursive:true});
	const big = join(import.meta.dirname, "shots", "big.json");
	writeFileSync(big, JSON.stringify(fresh));
	await go(page, `#/challenge/${list[0].id}`);
	await page.setViewportSize({ width: 1280, height: 850 });
	await page.screenshot({ path: `${import.meta.dirname}/shots/real-challenge-desktop.png`, fullPage: true });
	await page.setViewportSize({ width: 390, height: 844 });
	const t = Date.now();
	await page.locator("#league-file").setInputFiles(big);
	await page.locator(".status.busy").waitFor();
	await page.getByText("No finished season yet").waitFor();
	console.log(`${Math.round(statSync(big).size / 1e6)} MB file read in ${Date.now() - t} ms`);
	rmSync(big);
	await page.keyboard.press("Escape");
	for (const id of ["luka-dal", "mj-chi", "giannis-mil", "nets-bkn"]) {
		const file = join(import.meta.dirname, "../../livetest/live-" + id + ".json.gz");
		if (!existsSync(file)) continue;
		await page.locator("#league-file").setInputFiles(file);
		await page.getByLabel("Your name").waitFor();
		await page.getByRole("button", {name:"Save official score"}).waitFor();
		assert.equal(await page.locator("dialog .proof, dialog .error").count(),0);
		console.log(id, "eligible for official score");
		await page.keyboard.press("Escape");
	}
	await go(page, "#/make");
	const bases = await page.locator("#base option").count();
	assert.equal(await page.locator("#base option:checked").innerText(), "2026-27 preseason");
	await page.locator(".preview .roster").waitFor();
	assert.equal(await page.locator(".preview .news-photo").count(),0);
	assert.ok(await page.locator(".preview .roster").evaluate(el=>el.offsetWidth>200));
	assert.equal(await page.locator("#title").inputValue(),"Hawks rebuild");
	await page.getByText("More options").click();
	const tax = page.getByRole("checkbox",{name:/luxury tax/});
	await tax.check();
	await page.getByLabel("Salary cap").selectOption("hard");
	assert.ok(await tax.isDisabled());
	assert.ok(!await tax.isChecked());
	assert.equal(await page.locator("#title").inputValue(),"Hawks under a hard cap");
	await page.getByRole("button", { name: "Create challenge" }).click();
	await page.locator(".challenge").waitFor();
	assert.match(await page.locator(".feature .teamline").innerText(), /2026-27 Atlanta Hawks[\s\S]*5 seasons/);
	await page.locator(".challenge .roster li").first().waitFor();
	assert.equal(await page.locator("h1").innerText(),"Hawks under a hard cap");
	assert.match(await page.locator(".profile").innerText(), /Based on a soft cap/);
	assert.equal(await page.locator(".roster li").count(),5);
	const launched = JSON.parse(gunzipSync(await playCustom(page, ".challenge .play")));
	assert.equal(launched.gameAttributes.gmcDef.n, 5);
	await page.locator(".feature .progress-actions .btn").waitFor();
	assert.equal(await page.locator(".handoff").count(),1);
	await page.evaluate(()=>{window.open=()=>null;});
	await page.getByText("Start over").click();
	const file = page.waitForEvent("download");
	await page.getByRole("button", { name: "Download league file" }).click();
	const d = JSON.parse(gunzipSync(readFileSync(await (await file).path())));
	assert.deepEqual(d.gameAttributes, launched.gameAttributes);
	assert.match(d.gameAttributes.gmcId, /^c-/);
	assert.equal(d.gameAttributes.gmcDef.n, 5);
	assert.ok(d.players.length > 300);
	console.log(`${list.length} challenges, ${bases} starting points`);
});
