// node tests/shots.mjs   Screenshots of every screen into tests/shots, and a check for sideways overflow.
import { mkdirSync } from "node:fs";
import { copied, go, run, seedFriend, splitSeries, upload } from "./browser.mjs";

const DIR = new URL("shots/", import.meta.url);
mkdirSync(DIR, { recursive: true });
const path = (n) => new URL(n, DIR).pathname.replace(/^\/(\w:)/, "$1");

await run({ real: true }, async ({open}) => {
	await Promise.all([1280,390].map(async width => {
		const page = await open({width, height:850});
		const shot = async (name) => {
			if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw Error(name);
			await page.screenshot({path:path(name+"-"+width+".png"), fullPage:name !== "catalog"});
		};
		await shot("catalog");
		await page.getByLabel("Search challenges").fill("Chicago");
		await shot("search");
		await page.getByLabel("Search challenges").fill("");
		await go(page,"#/challenge/luka-dal");
		await shot("dallas");
		await go(page,"#/");
		await page.locator(".feature .play").evaluate(a=>a.addEventListener("click",e=>e.preventDefault()));
		await page.locator(".feature .play").click();
		await page.locator(".next").waitFor();
		await shot("started");
	}));
});

await run({}, async ({ open, problems }) => {
	const links = await Promise.all([seedFriend(open, "bad.json", "Bob"), seedFriend(open, "fired.json", "Maximiliana Wetherington")]);
	const session = async (label, size, more) => {
		const page = await open(size, { reducedMotion: "reduce", ...more });
		const shot = async (name) => {
			await page.waitForTimeout(250);
			await page.screenshot({ path: decodeURI(path(`${name}-${label}.png`)), fullPage: true });
			const wide = await page.evaluate(() => {
				const w = document.documentElement.clientWidth;
				return document.documentElement.scrollWidth > w ? [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 3).map((e) => `${e.tagName}.${e.className}`).join(" ") || "page" : "";
			});
			if (wide) problems.push(`${name}-${label} overflows: ${wide}`);
		};
		await shot("home-new");
		await go(page, "#/standings");
		await shot("empty");
		await go(page,"#/you");
		await shot("backup");
		await go(page, "#/");
		for (const l of links) {
			await page.goto(l);
			await page.locator(".notice").waitFor();
		}
		await shot("challenge-locked");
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
		await page.getByLabel("Leaderboard name").fill("Ann");
		await shot("review");
		await page.getByRole("button", {name:"Save official score"}).click();
		await page.locator(".result .bigscore").waitFor();
		await shot("result");
		await page.locator(".details summary").click();
		await shot("expanded");
		await page.evaluate(()=>scrollTo(0,0));
		if (label === "desktop") {
			const dl = page.waitForEvent("download");
			await page.getByRole("button", { name: "Download image" }).click();
			await (await dl).saveAs(decodeURI(path("share-card.png")));
		}
		await page.getByRole("link", { name: "vs Bob" }).click();
		await page.getByRole("heading", {name:"Head-to-head"}).waitFor();
		await shot("compare");
		await splitSeries(page);
		await go(page,"#/standings");
		await shot("standings");
		await upload(page, "fired.json", {practice:true});
		await page.getByRole("heading", { name: "Practice run" }).waitFor();
		await shot("result-fired");
		await go(page, "#/challenge/fix-luka");
		await shot("challenge-done");
		await go(page, "#/make");
		await shot("make");
		await page.getByLabel("Lose your best player every year").check();
		await page.getByLabel("Fired if you miss the playoffs").check();
		await page.getByLabel("Title (optional)").fill("Hawks with nothing left to lose and a long title");
		await page.getByLabel("Story (optional)").fill("We each get one try.\n\nLoser buys dinner.");
		await page.getByLabel("Deadline (optional)").fill("2027-03-01");
		await page.getByRole("button", { name: "Create challenge" }).click();
		await page.locator(".challenge").waitFor();
		await shot("custom");
		await go(page, "#/scoring");
		await shot("scoring");
		await go(page, "#/you");
		await shot("you");
		await go(page, "#/r/broken");
		await shot("broken-link");
		await go(page, "#/");
		await shot("home");
	};
	await Promise.all([session("desktop", { width: 1280, height: 850 }), session("phone", { width: 390, height: 844 }, { isMobile: true, hasTouch: true })]);
});
