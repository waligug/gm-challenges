// node tests/flow.mjs   Plays through the whole site with made-up exports.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { copied, fixture, fiveGMs, go, playCustom, run, seedFriend, splitSeries, upload } from "./browser.mjs";

const checkSheet = async (root, totals) => {
	assert.deepEqual(await root.locator(".points .limit").allTextContents(), ["30","35","15","10","10","100"]);
	assert.equal(await root.locator(".points .track").count(), totals.length * 5);
	await root.evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)));
	const bars = await root.locator(".stack").evaluateAll(bars => bars.map(bar => {
		const width = bar.getBoundingClientRect().width;
		const mark = bar.querySelector("i");
		const fill = [...bar.querySelectorAll("span")].reduce((sum,s) => sum + s.getBoundingClientRect().width, 0);
		return [100 * fill / width, Number(mark.style.getPropertyValue("--mark"))];
	}));
	assert.equal(bars.length, totals.length);
	for (const [i, [fill, mark]] of bars.entries()) {
		assert.ok(Math.abs(fill - totals[i]) < 0.1);
		assert.equal(mark, 43.2);
	}
};

await run({}, async ({ open, url }) => {
	const bobLink = await seedFriend(open, "bad.json", "Bob");
	const solo = await open({width:390, height:844});
	await upload(solo, "good.json", {name:"Ann"});
	await solo.locator(".report .seasons").waitFor();
	assert.equal(await solo.locator(".report .points .category:visible").count(), 5);
	assert.equal(await solo.locator(".proof,.box, .share input").count(), 0);
	await checkSheet(solo.locator(".report .sheet"), [64.1]);
	assert.equal(await solo.locator(".deals.lead .trade-verdict").innerText(), "Mavericks won by 7.5");
	assert.match(await solo.locator(".deals.lead").innerText(), /Became Remy Stone/);
	assert.equal(await solo.locator(".deal").count(), 2);
	assert.match(await solo.locator(".writeup").innerText(), /20.9 points above the computer’s average/);
	assert.equal(await solo.locator(".writeup h1").innerText(),"Mavericks win the 2029 title");
	await solo.getByRole("link",{name:"Get recap"}).click();
	assert.ok(await solo.locator("#recap:focus").count());
	assert.equal(await solo.locator(".grade").count(),0);
	assert.equal(await solo.locator(".category .reason").first().innerText(), "267-143");
	for (const key of ["record","rating","future","finances","playoffs"]) {
		const from = new URL(solo.url()).hash;
		await solo.locator(`.category a[href^="#/scoring/${key}"]`).click();
		await solo.locator(".selected-range:focus").waitFor();
		assert.equal(await solo.locator(".scoring details[open]").count(),2);
		assert.equal(await solo.locator(".scoring .sheet").count(),0);
		assert.equal(await solo.locator(".selected-range").count(),["finances","rating"].includes(key) ? 2 : 1);
		if (key!=="playoffs") await go(solo,from);
	}
	assert.deepEqual(await solo.locator(".guide td").allTextContents(), ["10","4","2.8","1.7","0.5","0"]);
	await solo.locator("#guide-seasons").selectOption("10");
	assert.equal(await solo.locator(".guide td").first().innerText(),"5");
	assert.equal(await solo.getByText("Grades").count(),0);
	await go(solo, "#/standings");
	assert.equal(await solo.locator(".totals tbody tr").count(), 1);
	assert.equal(await solo.locator(".totals tbody td").nth(1).textContent(), "0-0 in 0 shared");
	assert.equal(await solo.locator(".best").count(), 0);
	await solo.getByRole("button", {name:"Invite"}).waitFor();
	await solo.getByRole("heading",{name:"Overall standings"}).waitFor();
	await solo.context().close();
	const started = await open();
	for (const path of ["#/you","#/standings"]) {
		await go(started,path);
		assert.equal(await started.locator(".sample").count(),0);
		assert.equal(await started.locator(".example .play").count(),3);
	}
	await go(started,"#/");
	assert.doesNotMatch(await started.locator(".handoff").innerText(), /Scroll down/);
	await started.locator(".feature .play").evaluate(a => a.addEventListener("click",e => e.preventDefault()));
	await started.locator(".feature .play").click();
	const action = started.locator(".feature .progress-actions");
	await action.getByText("Start over").waitFor();
	assert.equal(await started.locator(".steps li").count(),4);
	const chooser = started.waitForEvent("filechooser");
	await action.getByRole("button",{name:"Upload finished league"}).click();
	assert.equal(await (await chooser).element().getAttribute("id"),"league-file");
	await go(started, "#/challenge/fix-luka");
	await action.getByText("Upload finished league").waitFor();
	assert.equal(await started.locator(".steps li").count(),4);
	const step = started.waitForEvent("filechooser");
	await started.locator(".feature .progress-actions .btn").click();
	assert.equal(await (await step).element().getAttribute("id"),"league-file");
	await upload(started, "good.json");
	await started.getByLabel("Your name").fill("Pat");
	await started.getByRole("button",{name:"Get recap"}).click();
	await started.getByRole("heading",{name:"Your run"}).waitFor();
	const privateText = await copied(started,"Copy text");
	assert.match(privateText,/^Mavericks win the 2029 title\nPat: /);
	assert.doesNotMatch(privateText,/Not on the leaderboard|1 title/);
	await upload(started, "good.json");
	await started.getByLabel("Your name").waitFor();
	assert.equal(await started.getByRole("button",{name:"Save official score"}).count(),0);
	assert.equal(await started.evaluate(()=>JSON.parse(localStorage["gm-challenges"]).me.name || ""),"");
	await started.context().close();
	const page = await open();
	const main = () => page.locator("main").innerText();

	// home
	assert.equal(await page.locator(".entry, .front-story, .feature").count(), 6);
	await page.getByRole("button", { name: "Classics" }).click();
	assert.equal(await page.locator(".entry").count(), 2);
	await page.getByRole("button", { name: "All", exact: true }).click();
	await page.getByLabel("Search challenges").fill("dallas 2025");
	assert.match(await page.locator(".headline").first().innerText(), /Life after Luka/);
	await page.locator(".headline").first().click();
	await page.locator(".challenge").waitFor();
	const href = await page.getByRole("link", { name: "Play Life after Luka" }).getAttribute("href");
	assert.equal(href, `https://play.basketball-gm.com/new_league#url=${encodeURIComponent(`${url}leagues/fix-luka.json.gz`)}`);

	// a friend's link hides the score
	await page.goto(bobLink);
	await page.getByText(/Bob finished.*Scores are hidden/).waitFor();
	await page.reload();
	await page.locator(".feature .notice").waitFor();
	await go(page, "#/");
	assert.match(await page.locator(".feature").innerText(), /Waiting for your score/i);
	assert.match(await page.locator(".feature .notice").innerText(), /Bob finished .* Scores are hidden until you finish/);
	await go(page, "#/challenge/fix-luka");
	assert.match(await page.locator(".feature .notice").innerText(), /Bob finished/);
	assert.match(await page.locator(".feature").innerText(), /Dallas traded Luka/);
	assert.match(await page.locator(".steps").innerText(), /2030 playoffs/);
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
		assert.match(await main(), /Scores are hidden/);
		assert.ok(!(await main()).includes(bobScore));
	}

	for (const data of ["{}", "[]", '{"gameAttributes":{}}', "not JSON"]) {
		await page.locator("#league-file").setInputFiles({name:"wrong.json",mimeType:"application/json",buffer:Buffer.from(data)});
		await page.locator("dialog").getByText("That isn't a Basketball GM league file").waitFor();
		await page.getByRole("button", {name:"Choose another file"}).waitFor();
		await page.keyboard.press("Escape");
	}
	// A modified starting roster may only be saved privately.
	const altered = JSON.parse(readFileSync(fixture("good.json")));
	for (const p of altered.players.slice(0, 10)) p.born.year++;
	await page.locator("#league-file").setInputFiles({name:"altered.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify(altered))});
	await page.locator("dialog").getByText("Different start: 380 of 390 players match.").waitFor();
	assert.equal(await page.getByRole("button", { name:"Save official score" }).count(), 0);
	await page.keyboard.press("Escape");

	// uploads that don't count
	await go(page, "#/standings");
	assert.equal(await page.locator(".series").count(), 0);
	assert.equal(await page.locator(".totals tbody tr").count(), 1);
	assert.equal(await page.locator(".match .play").count(), 1);
	assert.match(await main(), /Hidden until you finish Life after Luka/);
	assert.ok(!(await main()).includes(bobScore));
	await go(page, "#/");
	assert.equal(await page.getByLabel("Your name").count(), 0);
	for (const [file, msg] of [["notleague.json", "isn't a Basketball GM league file"], ["wrongteam.json", "You need to be running Dallas Mavericks"], ["god.json", "God Mode was used"], ["progress.json", "2 of 5 seasons complete"]]) {
		await upload(page, file);
		await page.locator("dialog").getByText(msg).waitFor();
		assert.equal(await page.getByLabel("Your name").count(), Number(file === "god.json"));
		assert.equal(await page.getByRole("button", { name:"Get recap" }).count(), Number(file === "god.json"));
		await page.keyboard.press("Escape");
	}
	assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage["gm-challenges"]).results["fix-luka"]).length), 1, "nothing saved yet");
	await page.reload();
	assert.match(await page.locator(".next").innerText(), /2 of 5 complete/);
	await upload(page, "fired.json", { practice: true });
	await page.getByRole("heading", { name: "Your run" }).waitFor();
	assert.equal(await page.getByRole("button", { name: "Copy link to compare" }).count(), 0);
	await go(page, "#/challenge/fix-luka");
	assert.ok(!(await main()).includes(bobScore), "practice must not unlock scores");

	// official, gzipped, dropped rather than picked
	const bytes = [...readFileSync(fixture("good.json.gz"))];
	const dt = await page.evaluateHandle((b) => {
		const d = new DataTransfer();
		d.items.add(new File([new Uint8Array(b)], "x.json.gz"));
		return d;
	}, bytes);
	await page.locator("main").dispatchEvent("drop", { dataTransfer: dt });
	await page.getByText("Goes on the leaderboard and can't be changed. Includes a recap.").waitFor();
	await page.getByText("This run can never go on the leaderboard.").waitFor();
	assert.equal(await page.evaluate(()=>document.activeElement.id),"player-name");
	await page.getByLabel("Your name").fill("Ann");
	assert.equal(await page.locator("dialog .sheet, dialog .scoreblock, dialog .total").count(), 0);
	assert.equal(await page.locator("dialog .teamline").innerText(),"2025-26 Dallas Mavericks, 5 seasons");
	assert.equal(await page.locator("dialog .proof").count(), 0);
	await page.getByRole("button",{name:"Save official score"}).click();
	await page.locator(".verdict").waitFor();
	assert.match(await main(), /Ann wins by 48.1/);
	assert.match(await main(), /Ann won 9 playoff rounds to Bob's 0, worth 17.3 points/);
	assert.match(await page.locator(".gap-reason").innerText(), /Ann won .* playoff rounds/);
	assert.equal(await page.locator(".scoreboard .uniform").count(),0);
	assert.equal(await page.locator(".matchups").count(), 0);
	assert.equal(await page.locator(".box .total .gap").innerText(), "+48.1");
	await checkSheet(page.locator(".scores"), [64.1,16]);
	assert.equal(await page.locator(".verdict .share").count(), 1);
	assert.doesNotMatch(await page.locator(".box .records").innerText(),/Record|Final rating/);
	assert.match(await page.locator(".box .category").last().innerText(),/Profit -?\$/);
	assert.equal(await page.locator(".paired-log .year").count(),2);
	assert.equal(await page.getByText("Full leaderboard").count(),0);
	await page.locator(".details summary").click();
	const message = await copied(page,"Copy link to compare");
	assert.ok(message.startsWith("Ann finished Life after Luka. Play it and compare: "+url));
	const annLink = message.split("compare: ").at(-1);
	const recap = await copied(page, "Copy text");
	assert.match(recap, /^Mavericks win the 2029 title\nAnn: 64\.1 out of 100, 20\.9 above the computer\n/);
	assert.match(recap, /2028-29: 63-19, champions\n/);
	assert.match(recap, /Total: 267-143\nBest trade: .+ from the Lakers \(\+7\.5 win shares\)\nLife after Luka \(2025-26 Dallas Mavericks\)\nChallenge: \S+#\/challenge\/fix-luka$/);
	const dl = page.waitForEvent("download");
	await page.getByRole("button", { name: "Save image" }).click();
	assert.equal((await dl).suggestedFilename(), "life-after-luka-ann.png");
	await page.goto(bobLink);
	await page.waitForURL(/#\/compare\//);
	await page.getByRole("heading", { name: "Head-to-head" }).waitFor();
	assert.ok((await main()).includes(bobScore));
	await go(page, "#/challenge/fix-luka");
	assert.equal(await page.locator(".ranked li").count(),2);
	assert.equal(await page.getByRole("button",{name:"Copy link to compare"}).count(),1);
	assert.equal(await page.getByRole("link",{name:"Report",exact:true}).count(),0);
	assert.equal(await page.getByText("Compare",{exact:true}).count(),1);
	assert.equal(await page.locator(".box").count(),0);
	assert.equal(await page.locator(".share input").count(),0);
	await upload(page,"bad.json");
	await page.locator("dialog .notice a").waitFor();
	assert.equal(await page.getByText(/Saving as|after saving/).count(),0);
	assert.equal(await page.locator("dialog .notice a").innerText(),"64.1");
	assert.doesNotMatch(await page.locator("dialog").innerText(), /Official score saved/);
	await page.getByRole("button",{name:"Get recap"}).click();
	await page.getByRole("heading", { name: "Your run" }).waitFor();

	await splitSeries(page);
	await go(page, "#/standings");
	assert.equal(await page.locator(".series").count(), 0);
	assert.match(await page.locator(".match a[href^=\"#/compare/\"]").first().getAttribute("href"), /^#\/compare\//);
	assert.equal(await page.locator(".totals tbody tr").count(), 2);
	await page.locator(".match a").last().click();
	await page.getByRole("heading", { name:"Head-to-head" }).waitFor();
	assert.ok(page.url().includes("/compare/fix-brooklyn/"));

	await page.setViewportSize({width:390, height:844});
	await fiveGMs(page);
	await go(page, "#/standings");
	assert.equal(await page.locator(".totals tbody tr").count(), 5);
	assert.equal(await page.locator(".leaders-rail li").count(),4);
	assert.equal(await page.locator(".match").count(), 4);
	const top = page.locator(".totals tbody tr").first();
	assert.equal(await top.locator("th").innerText(), "Sam");
	assert.equal(await top.locator(".best").count(), 1);
	assert.equal(await top.locator("td").nth(1).textContent(), "1-0 in 1 shared");
	assert.equal(await page.locator(".totals tbody tr").filter({hasText:"Bob"}).locator("td").nth(1).textContent(), "1-2 in 2 shared");
	assert.equal(await page.locator(".totals tbody tr").filter({hasText:"Ann"}).locator("td").nth(2).innerText(), "3");
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	assert.equal(await page.locator(".match").first().locator(".best").count(), 0);
	assert.ok(await page.getByRole("button", {name:"Invite"}).count());
	assert.equal(await page.locator(".match .play").count(), 1);
	await go(page, "#/challenge/fix-luka");
	assert.equal(await page.locator(".ranked li").count(), 3);
	await page.getByLabel("Include everyone's scores").check();
	const board = (await copied(page, "Copy link to compare")).split("compare: ").at(-1);
	await page.locator(".ranked li").filter({hasText:"Sam"}).getByText("Compare").click();
	await page.getByRole("heading", {name:"Tie", exact:true}).waitFor();
	await page.getByRole("link",{name:"Full leaderboard"}).waitFor();
	assert.equal(await page.locator(".box .best").count(), 0);
	assert.equal(await page.locator(".gap").first().innerText(), "0.0");
	assert.equal(await page.locator(".years").isVisible(), true);
	assert.equal(await page.locator(".years .best-season, .years .star").count(),0);
	assert.equal(await page.locator(".years .year:visible").count(),2);
	// the leaderboard link merges, twice is harmless, order doesn't matter
	const cat = await open();
	for (const l of [annLink, board, board, bobLink]) {
		await cat.goto(l);
		await cat.locator(".notice").waitFor();
	}
	assert.match(await cat.locator(".feature .notice").innerText(), /Ann, Bob, and Sam finished/);

	// custom challenge, with hostile text
	await page.setViewportSize({ width:1280, height:850 });
	await go(page, "#/make");
	await page.getByLabel("Starting point").selectOption("fix-2011");
	await page.getByLabel("Team", { exact: true }).selectOption({ label: "Denver Nuggets" });
	await page.getByRole("button", { name: "3", exact: true }).click();
	await page.getByLabel("Difficulty").selectOption("Hard");
	await page.getByText("More options").click();
	await page.getByLabel("No trades").check();
	await page.getByLabel("Title").fill('<img src=x onerror="window.pwned=1">');
	await page.getByLabel("Story (optional)").fill("<script>window.pwned=1</script>");
	await page.getByLabel("Deadline (optional)").fill("2027-03-01");
	await page.getByRole("button", { name: "Create challenge" }).click();
	await page.locator(".challenge h1").waitFor();
	const link = await copied(page, "Copy invite link");
	await page.getByText("Invite link copied").waitFor();
	await page.getByRole("button",{name:"Copied",exact:true}).waitFor();
	await page.locator("#toast").waitFor({state:"hidden"});
	assert.equal(await page.locator("#toast").textContent(), "");
	assert.equal(await page.locator(".story .steps li").count(),4);
	assert.match(await page.locator(".challenge aside").innerText(), /Based on standard rules/);
	assert.equal(link, '<img src=x onerror="window.pwned=1">, 3 seasons. Play it and compare: '+page.url());
	await cat.goto(link.split("compare: ").at(-1));
	await cat.locator(".challenge h1").waitFor();
	assert.equal(await cat.locator("h1").innerText(), '<img src=x onerror="window.pwned=1">');
	assert.equal(await cat.evaluate(() => window.pwned), undefined);
	const game = JSON.parse(gunzipSync(await playCustom(cat, ".feature .play")));
	await cat.locator(".feature .progress-actions").waitFor();
	assert.equal(await cat.locator(".fallback").count(),0);
	await cat.evaluate(()=>{ window.savedOpen=window.open; window.open=()=>null; });
	await cat.getByText("Start over").click();
	await cat.evaluate(()=>{ window.open=window.savedOpen; });
	const file = cat.waitForEvent("download");
	await cat.getByRole("button", { name: "Download league file" }).click();
	const ga = JSON.parse(gunzipSync(readFileSync(await (await file).path()))).gameAttributes;
	assert.deepEqual(game.gameAttributes, ga);
	await cat.keyboard.press("Escape");
	await go(cat, "#/");
	await cat.getByRole("button", {name:"Custom",exact:true}).click();
	await cat.locator(".catalog .progress-actions .btn").waitFor();
	const fromHome = JSON.parse(gunzipSync(await playCustom(cat, ".catalog .progress-actions .textbtn")));
	assert.deepEqual(fromHome.gameAttributes, ga);
	assert.deepEqual([ga.userTid, ga.difficulty, ga.challengeNoTrades, ga.gmcId.startsWith("c-")], [7, 0.25, true, true]);
	assert.equal(ga.gmcId, await page.evaluate(() => Object.keys(JSON.parse(localStorage["gm-challenges"]).customs)[0]));

	assert.equal(ga.gmcDef.b, "fix-2011");
	const fresh = await open();
	const send = async (gameAttributes) => fresh.locator("#league-file").setInputFiles({name:"file.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify({gameAttributes, teams:[{tid:7,seasons:[{season:2010}]}]}))});
	await send({season:2010});
	await fresh.getByText("Start from a challenge's Play button, then upload that league.").waitFor();
	await fresh.keyboard.press("Escape");
	await send({...ga, gmcDef:{...ga.gmcDef, b:"constructor"}});
	await fresh.locator("dialog .error").waitFor();
	await fresh.keyboard.press("Escape");
	await send({...ga, gmcDef:{...ga.gmcDef, n:4}});
	await fresh.getByText("The custom rules don't match this file.").waitFor();
	await fresh.keyboard.press("Escape");
	await send(ga);
	await fresh.locator(".sofar").waitFor();
	assert.equal(await fresh.evaluate(()=>Object.keys(JSON.parse(localStorage["gm-challenges"]).customs)[0]),ga.gmcId);
	assert.equal(await fresh.evaluate(() => window.pwned), undefined);

	// broken links, then backup
	for (const h of ["#/r/abc", "#/custom/abc", "#/r/", "#/nope", "#/challenge/constructor", "#/result/a/b"]) {
		await go(cat, h);
		assert.ok(await cat.getByRole("link", { name: "All challenges" }).count(), h);
	}
	await go(page, "#/you");
	assert.equal(await page.locator(".backup").getAttribute("open"),null);
	assert.equal(await page.locator(".games li").filter({hasText:"Life after Luka"}).count(),1);
	assert.equal(await page.locator(".season-history option").count(),3);
	assert.ok(await page.locator(".trophy-case .cup").count());
	await page.locator(".season-history select").selectOption({label:"Life after Luka"});
	assert.equal(await page.locator(".season-history .finish-line").count(),5);
	assert.equal(await page.locator(".season-history .cup").count(),1);
	await page.locator(".backup summary").click();
	const code = await copied(page, "Copy backup code");
	await go(cat, "#/you");
	await cat.locator(".backup summary").click();
	await cat.getByLabel("Backup code",{exact:true}).fill(code);
	await cat.getByRole("button", { name: "Restore" }).click();
	await cat.getByRole("link", { name: "Ann" }).waitFor();
	await go(cat, "#/challenge/fix-luka");
	assert.equal(await cat.locator(".ranked li").count(), 3);
	await go(cat, "#/you");
	await cat.getByLabel("Your name").fill("Annie");
	await cat.getByRole("button", { name: "Save" }).click();
	await go(cat, "#/challenge/fix-luka");
	assert.match(await cat.locator(".ranked .me").innerText(), /Annie/);

	// keyboard
	await go(page, "#/");
	await page.reload();
	await page.locator(".entry").first().waitFor();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	assert.equal(await page.evaluate(() => document.activeElement.id), "main");
});
