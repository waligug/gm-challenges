// node tests/shots.mjs   Screenshots of every screen into tests/shots, and a check for sideways overflow.
import { mkdirSync } from "node:fs";
import { copied, go, run, seedFriend, upload } from "./browser.mjs";

const DIR = new URL("shots/", import.meta.url);
mkdirSync(DIR, { recursive: true });
const path = (n) => new URL(n, DIR).pathname.replace(/^\/(\w:)/, "$1");

await run({}, async ({ open, problems }) => {
	const links = await Promise.all([seedFriend(open, "fix-luka", "bad.json", "Bob"), seedFriend(open, "fix-luka", "fired.json", "Maximiliana Wetherington")]);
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
		for (const l of links) {
			await page.goto(l);
			await page.locator(".notice").waitFor();
		}
		await shot("challenge-locked");
		await upload(page, "fix-luka", "god.json", { name: "Ann" });
		await page.locator(".notice.bad").waitFor();
		await shot("upload-error");
		await upload(page, "fix-luka", "progress.json");
		await page.locator(".sofar").waitFor();
		await shot("upload-sofar");
		await upload(page, "fix-brooklyn", "good.json");
		await page.locator(".notice.bad").waitFor();
		await upload(page, "fix-luka", "good.json");
		await page.locator(".bigscore").waitFor();
		await shot("result");
		if (label === "desktop") {
			const dl = page.waitForEvent("download");
			await page.getByRole("button", { name: "Download image" }).click();
			await (await dl).saveAs(decodeURI(path("share-card.png")));
		}
		await page.getByRole("button", { name: "Compare" }).click();
		await page.locator(".versus").waitFor();
		await shot("compare");
		await upload(page, "fix-luka", "fired.json");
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
