// node tests/shots.mjs   Screenshots of every screen into tests/shots, with geometry, typography and contrast checks.
import { audit, findings } from "./audit.mjs";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fiveGMs, go, run, seedFriend, splitSeries, upload } from "./browser.mjs";

const DIR = new URL("shots/", import.meta.url);
mkdirSync(DIR, { recursive: true });
const path = (n) => new URL(n, DIR).pathname.replace(/^\/(\w:)/, "$1");

await run({ real: true }, async ({open}) => {
	await Promise.all([1280,768,390].map(async width => {
		const page = await open({width, height:850}, {reducedMotion:"reduce"});
		const shot = async (name) => {
			await page.waitForFunction(()=>!document.querySelector(".recap-picture img:not([src])"));
			await page.locator("main img:visible").evaluateAll(images => Promise.all(images.map(i=>{ i.loading="eager"; return i.decode(); })));
			if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw Error(name);
			await audit(page,name+"-"+width);
			await page.screenshot({path:path(name+"-"+width+".png"), fullPage:name !== "catalog"});
		};
		if (await page.locator(".entry:visible").count() !== 12) throw Error("Uncollapsed catalog");
		await shot("catalog");
		await shot("catalog-full");
		if (width===390 && !await page.locator(".hero").evaluate(el=>el.offsetWidth===el.parentElement.clientWidth)) throw Error("Narrow lead photo");
		await page.getByRole("button", {name:"Show all 40"}).click();
		await shot("catalog-all");
		await page.getByLabel("Search challenges").fill("Chicago");
		await shot("search");
		await page.getByLabel("Search challenges").fill("zzz");
		await shot("no-results");
		if (await page.getByLabel("Pick a team").isVisible()) await page.getByLabel("Pick a team").selectOption("Los Angeles Lakers");
		else await page.getByRole("button",{name:"Los Angeles Lakers",exact:true}).click();
		await shot("team");
		await page.getByRole("button",{name:"All",exact:true}).click();
		await page.getByLabel("Search challenges").fill("");
		await go(page,"#/standings");
		await shot("standings-new");
		await go(page,"#/you");
		await shot("profile-new");
		await go(page,"#/scoring");
		await page.locator(".scoring details[open] .ranges").waitFor();
		await shot("scoring-new");
		await go(page,"#/scoring/rating");
		await shot("scoring-range");
		await go(page,"#/credits");
		await shot("credits");
		const photoCount = await page.locator(".credits li").count();
		if (photoCount) {
			await page.evaluate(async () => {
				const { site } = await import("./site.js");
				const { picture } = await import("./photos.js");
				const { h } = await import("./dom.js");
				const photos = site.scenarios.map(c => {
					const img = picture(c, "result");
					return h("div", { class: "summary" }, h("div", { class: "band" }, img), c.id);
				});
				const grid = h("div", {id:"crops"}, photos);
				grid.style.display = "grid";
				grid.style.gridTemplateColumns = innerWidth > 740 ? "repeat(3, minmax(0,1fr))" : "auto";
				grid.style.gap = "6px";
				for (const item of photos) {
					item.style.display = "block";
					item.style.fontSize = "12px";
				}
				document.querySelector("main").replaceChildren(grid);
			});
			await shot("comparison-crops");
		}
		await go(page,"#/challenge/luka-dal");
		await shot("dallas");
		await page.locator(".cover .credit a").click();
		await page.locator(".credits li").first().waitFor();
		if (!await page.locator(".credits li").first().locator('a[href="#/challenge/luka-dal"]').count()) throw Error("Wrong photo credit");
		await go(page,"#/make");
		await page.locator(".roster").waitFor();
		await shot("create");
		await page.getByLabel("Salary cap").selectOption("hard");
		await page.getByRole("button", { name: "Create challenge" }).click();
		await page.locator(".challenge .roster").waitFor();
		await shot("custom-start");
		await go(page,"#/");
		await page.locator(".feature .play").evaluate(a=>a.addEventListener("click",e=>e.preventDefault()));
		await page.locator(".feature .play").click();
		await page.locator(".next").waitFor();
		await shot("started");
		if (width === 1280 && !await page.locator(".feature .actions").evaluate(el=>{
			const rects = [...el.querySelectorAll("a,button")].map(e=>e.getBoundingClientRect());
			return Math.max(...rects.map(r=>r.top)) < Math.min(...rects.map(r=>r.bottom));
		})) throw Error("In-progress controls wrapped");
		await page.locator(".progress-actions .btn").first().waitFor();
		// Review every team in the live feature and header layouts, including long headlines.
		for (const home of [true, false]) {
			const stack = home ? ".home .center" : ".challenge .story";
			for (let start = 0; start < 40; start += 10) {
				await page.evaluate(async ({home, start}) => {
					const { feature } = await import("./view-challenge.js");
					const { site } = await import("./site.js");
					const { h } = await import("./dom.js");
					const group = site.scenarios.slice(start, start + 10);
					const column = h("div", {class: home ? "center" : "story"}, group.map(c => feature(c, home)));
					document.querySelector("main").replaceChildren(h("div", {class: home ? "home" : "challenge"}, column));
				}, {home, start});
				if (await page.locator(stack + " :is(.club-emblem,img.news-photo,img.portrait-img)").count() !== 10 || await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw Error("Photo or logo layout " + start);
				await page.locator(stack + " img").evaluateAll(images => Promise.all(images.map(i=>i.decode())));
				await audit(page,stack+"-"+start+"-"+width);
				await page.locator(stack).screenshot({path:path(start + "-" + (home ? "features" : "headers") + width + ".png")});
			}
		}
		const file = fileURLToPath(new URL("../../livetest/live-luka-dal.json.gz",import.meta.url));
		if (existsSync(file)) {
			await page.reload();
			await page.locator("#league-file").setInputFiles(file);
			await page.getByLabel("Your name").fill("Ann");
			await page.getByRole("button", {name:"Save official score"}).click();
			await page.locator(".report .sheet").waitFor();
			await shot("live-result");
			if (!await page.locator(".flow .sheet + .line-score").count()) throw Error("Missing season log after points");
			if (width === 1280) {
				if (!await page.locator(".flow").evaluate(el => {
					const chart = el.querySelector(".charts"), trades = el.querySelector(".trade-log");
					return !chart || chart.offsetTop===trades.offsetTop && chart.offsetHeight===trades.offsetHeight;
				})) throw Error("Revenue left a gap next to trades");
				const dl = page.waitForEvent("download");
				await page.getByRole("button", { name: "Save image" }).click();
				await (await dl).saveAs(decodeURI(path("live-card.png")));
			}
			await page.evaluate(async () => {
				const { store, find, context } = await import("./site.js");
				const c = find("luka-dal"), r = store.mine(c.id);
				store.importBundle(store.bundle(c,[{...r,pid:"p123456789abc",name:"Sam"}]),context());
			});
			await page.reload();
			await page.locator(".verdict").waitFor();
			await shot("live-duel");
			await go(page,"#/standings");
			await shot("live-standings");
			await go(page,"#/you");
			await shot("live-profile");
		}
	}));
});

await run({}, async ({ open, problems }) => {
	const links = await Promise.all([seedFriend(open, "bad.json", "Bob"), seedFriend(open, "fired.json", "Maximiliana Wetherington")]);
	const session = async (label, size, more) => {
		const page = await open(size, { reducedMotion: "reduce", ...more });
		const shot = async (name) => {
			await page.waitForTimeout(250);
			await audit(page,name+"-"+label);
			await page.screenshot({ path: decodeURI(path(`${name}-${label}.png`)), fullPage: !(await page.locator("dialog[open]").count()) });
			const wide = await page.evaluate(() => {
				const w = document.documentElement.clientWidth;
				return document.documentElement.scrollWidth > w ? [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 3).map((e) => `${e.tagName}.${e.className}`).join(" ") || "page" : "";
			});
			if (wide) problems.push(`${name}-${label} overflows: ${wide}`);
		};
		await shot("home-new");
		const solo = await open(size, {reducedMotion:"reduce", ...more});
		await upload(solo, "good.json", {name:"Ann"});
		await solo.locator(".report .seasons").waitFor();
		await audit(solo,"solo-"+label);
		await solo.screenshot({path:path("solo-"+label+".png"), fullPage:true});
		await go(solo,"#/");
		await audit(solo,"after-one-"+label);
		await solo.screenshot({path:path("after-one-"+label+".png"), fullPage:true});
		await go(solo,"#/standings");
		await audit(solo,"solo-standings-"+label);
		await solo.screenshot({path:path("solo-standings-"+label+".png"),fullPage:true});
		await solo.goto(links[0]);
		await solo.locator(".verdict").waitFor();
		await audit(solo,"duel-"+label);
		await solo.screenshot({path:path("duel-"+label+".png"),fullPage:true});
		await splitSeries(solo);
		await go(solo, "#/standings");
		await audit(solo,"two-gms-"+label);
		await solo.screenshot({path:path("two-gms-"+label+".png"),fullPage:true});
		await fiveGMs(solo);
		await solo.reload();
		await solo.locator(".totals").waitFor();
		await audit(solo,"five-gms-"+label);
		await solo.screenshot({path:path("five-gms-"+label+".png"),fullPage:true});
		if (await solo.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push("Standings overflow");
		await solo.getByRole("link", {name:"Compare", exact:true}).nth(1).click();
		await solo.locator(".verdict").waitFor();
		await audit(solo,"tie-"+label);
		await solo.screenshot({path:path("tie-"+label+".png"),fullPage:true});
		await solo.context().close();
		await go(page, "#/standings");
		await shot("empty");
		await go(page,"#/you");
		await shot("backup");
		await page.locator(".backup summary").click();
		await shot("backup-open");
		await go(page, "#/");
		for (const l of links) {
			await page.goto(l);
			await page.locator(".notice").waitFor();
		}
		await shot("challenge-locked");
		await go(page,"#/");
		await shot("waiting");
		await go(page,"#/standings");
		await shot("locked-standings");
		await go(page,"#/challenge/fix-luka");
		await upload(page, "notleague.json");
		await page.locator("dialog .error").waitFor();
		await shot("invalid");
		await page.keyboard.press("Escape");
		await upload(page, "god.json");
		await page.locator(".notice.bad").waitFor();
		await shot("upload-error");
		await page.keyboard.press("Escape");
		await upload(page, "progress.json");
		await page.locator(".sofar").waitFor();
		await shot("upload-sofar");
		await page.keyboard.press("Escape");
		await upload(page, "good.json");
		await page.getByLabel("Your name").fill("Ann");
		await shot("review");
		await page.getByRole("button", {name:"Save official score"}).click();
		await page.locator(".result .box").waitFor();
		await shot("result");
		await upload(page,"bad.json");
		await page.locator("dialog .notice a").waitFor();
		await shot("second-upload");
		await page.keyboard.press("Escape");
		await page.locator(".details summary").click();
		await shot("expanded");
		await page.evaluate(()=>scrollTo(0,0));
		if (label === "desktop") {
			const dl = page.waitForEvent("download");
			await page.getByRole("button", { name: "Save image" }).click();
			await (await dl).saveAs(decodeURI(path("share-card.png")));
		}
		await page.locator(".ranked li").filter({hasText:"Bob"}).getByText("Compare").click();
		await page.getByRole("heading", {name:"Head-to-head"}).waitFor();
		await shot("compare");
		if (size.width === 1280 && await page.evaluate(()=>document.body.scrollHeight>1000)) problems.push("Long comparison");
		if (label === "phone") {
			await page.locator(".paired-log summary").click();
			await shot("seasons-closed");
		}
		await splitSeries(page);
		await go(page,"#/standings");
		await shot("standings");
		await fiveGMs(page);
		await page.reload();
		await page.locator(".totals").waitFor();
		await shot("multiple");
		await upload(page, "fired.json", {practice:true});
		await page.getByRole("heading", { name: "Your run" }).waitFor();
		await shot("result-fired");
		if (size.width===390 && !await page.locator(".recap-actions").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight)) throw Error("Recap actions below the fold");
		await page.locator(".recap summary").click();
		await shot("recap-preview");
		if (label==="phone") {
			const dl = page.waitForEvent("download");
			await page.getByRole("button",{name:"Save image"}).click();
			await (await dl).saveAs(decodeURI(path("recap-only.png")));
		}
		await go(page, "#/challenge/fix-luka");
		await shot("challenge-done");
		await page.getByText("All stats").click();
		await page.locator(".result .ranked").waitFor();
		await shot("all-stats");
		await go(page, "#/make");
		await shot("make");
		await page.getByText("More options").click();
		await page.getByLabel("Lose your best player every year").check();
		await page.getByLabel("Fired if you miss the playoffs").check();
		await page.getByLabel("Title").fill("Atlanta Hawks with two roster restrictions");
		await page.getByLabel("Story (optional)").fill("Use the original draft class.");
		await page.getByLabel("Deadline (optional)").fill("2027-03-01");
		await shot("options");
		await page.getByRole("button", { name: "Create challenge" }).click();
		await page.locator(".challenge").waitFor();
		await page.locator(".roster").waitFor();
		await shot("custom");
		await page.evaluate(()=>{window.open=()=>null;});
		await page.locator(".feature .play").click();
		await shot("fallback");
		await page.keyboard.press("Escape");
		await go(page, "#/scoring");
		await shot("scoring");
		await go(page, "#/you");
		await shot("you");
		await go(page, "#/r/broken");
		await shot("broken-link");
		await go(page, "#/");
		await shot("home");
		await page.evaluate(async () => {
			const {store,find} = await import("./site.js");
			const {lineScore} = await import("./linescore.js");
			const c = find("fix-luka");
			const gms = store.leaderboard(c).rows.slice(0,2);
			for (const p of gms) p.run.seasons = p.run.seasons.concat(p.run.seasons);
			const log = lineScore({...c,seasons:10},gms);
			log.open = true;
			document.querySelector("main").replaceChildren(log);
		});
		await shot("ten-seasons");
	};
	await Promise.all([session("desktop", { width: 1280, height: 850 }), session("tablet",{width:768,height:900}), session("phone", { width: 390, height: 844 }, { isMobile: true, hasTouch: true })]);
});


if (findings.size) throw Error(findings.size+" distinct layout or contrast failures");
