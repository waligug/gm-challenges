// A short recap of a run to paste into a chat, and the same thing as a plain picture.
import { logoURL } from "./art.js";
import { fixed, h, record, seasonName } from "./dom.js";
import { MAX } from "./lib/score.js";
import { finishLabel } from "./playoffs.js";
import { ROOT, copyButton, saveBlob, slug, toast } from "./site.js";
import { isTitle, runFacts, who } from "./run-story.js";
import { colors } from "./sheet.js";

const FONT = "Arial, sans-serif";
const totals = r => {
	const facts = runFacts(r);
	return [facts.record, facts.titles.length && facts.finish, r.fired && "fired"].filter(Boolean).join(", ");
};
const versus = (r, par) => {
	if (par === null) return "";
	const gap = Math.round((r.total - par) * 10) / 10;
	return gap ? `${fixed(Math.abs(gap))} ${gap > 0 ? "above" : "below"} the computer` : "level with the computer";
};
const lower = (t) => t[0].toLowerCase() + t.slice(1);


export const recapText = (c, r, par, practice) => [
	`${c.title} (${seasonName(c.firstSeason)} ${c.team})`,
	`${who(r) ? who(r) + ": " : ""}${fixed(r.total)} out of 100, ${lower(runFacts(r).finish)}${par === null ? "" : ", " + versus(r, par)}${practice ? " (Not on the leaderboard)" : ""}`,
	"",
	...r.run.seasons.map((s) => `${seasonName(s.season)}: ${record(s)}, ${lower(finishLabel(s))}`),
	"",
	`Total: ${totals(r)}`,
	...(c.custom ? [] : [`Challenge: ${ROOT}#/challenge/${c.id}`]),
].join("\n");

const WIDTH = 1000, ROW = 44, TOP = 238;
const heightOf = (r) => TOP + ROW * (Math.max(r.run.seasons.length, Object.keys(MAX).length) + 1) + 72;

const loadLogo = async (src) => {
	if (!src) return null;
	const img = new Image();
	img.crossOrigin = "anonymous";
	img.src = src;
	try { await img.decode(); return img; } catch { return null; }
};

export const recapImage = async (c, r, par, practice) => {
	const seasons = r.run.seasons, W = WIDTH, H = heightOf(r), M = 40;
	const cats = Object.entries(r.categories);
	const [logo, ball] = await Promise.all([loadLogo(logoURL(c)),loadLogo(new URL("favicon.svg",ROOT).href)]);
	const canvas = h("canvas", { width: W, height: H });
	const x = canvas.getContext("2d");
	const text = (t, px, py, size, { bold, align = "left", color = "#111", max } = {}) => {
		x.fillStyle = color;
		x.textAlign = align;
		do x.font = `${bold ? "bold " : ""}${size}px ${FONT}`;
		while (max && x.measureText(t).width > max && --size >= 22);
		x.fillText(t, px, py, max);
	};
	const line = (y, color = "#ccc", height = 1) => { x.fillStyle = color; x.fillRect(M, y, W - 2 * M, height); };
	x.fillStyle = "#fff";
	x.fillRect(0, 0, W, H);
	x.fillStyle = "#003695";
	x.fillRect(0,0,W,48);
	if (ball) x.drawImage(ball,M,4,40,40);
	text("GM CHALLENGES",M+50,33,26,{bold:true,color:"#fff"});
	if (practice) text("Not on the leaderboard",W-M,32,22,{align:"right",color:"#fff"});
	let left = M;
	if (logo) {
		const k = Math.min(100 / logo.naturalWidth, 100 / logo.naturalHeight);
		x.drawImage(logo, M + 50 - logo.naturalWidth * k / 2, 126 - logo.naturalHeight * k / 2, logo.naturalWidth * k, logo.naturalHeight * k);
		left += 122;
	}
	text(c.title, left, 100, 36, { bold: true, max: 690 - left });
	text(`${seasonName(c.firstSeason)} ${c.team}`, left, 134, 22, { color: "#444", max: 690 - left });
	text([who(r),runFacts(r).finish].filter(Boolean).join(" · "), left, 170, 23, { bold: true, max: 690 - left });
	text(fixed(r.total), W - M, 118, 72, { bold: true, align: "right" });
	text("out of 100", W-M, 144, 22, {color:"#444",align:"right"});
	text(versus(r, par), W - M, 172, 22, { color: "#444", align: "right", max: 300 });
	line(200, "#111", 3);
	const MID = 610;
	const rowY = (i) => TOP + i * ROW;
	text("Season", M, rowY(0), 22, { color: "#555" });
	text("Record", 180, rowY(0), 22, { color: "#555" });
	text("Playoffs", 300, rowY(0), 22, { color: "#555" });
	text("Points", MID, rowY(0), 22, { color: "#555" });
	seasons.forEach((s, i) => {
		const y = rowY(i + 1), bold = isTitle(s);
		text(seasonName(s.season), M, y, 22, { bold });
		text(record(s), 180, y, 22, { bold });
		text(finishLabel(s), 300, y, 22, { bold, max: 270 });
	});
	cats.forEach(([k, cat], i) => {
		const y = rowY(i + 1);
		x.fillStyle = colors[k];
		x.fillRect(MID, y - 14, 12, 12);
		text(cat.label, MID + 22, y, 22, { max: 190 });
		text(`${fixed(cat.points)} / ${MAX[k]}`, W - M, y, 22, { align: "right" });
	});
	line(H - 62);
	text(totals(r), M, H - 26, 22, { bold: true });
	text("waligug.github.io/gm-challenges", W - M, H - 26, 22, { align: "right", color: "#444" });
	return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Image unavailable")), "image/png"));
};

export const recapBox = (c, r, par, practice) => {
	const text = recapText(c, r, par, practice);
	const image = recapImage(c, r, par, practice);
	const img = h("img", { alt: "Recap picture with the same details", width: WIDTH, height: heightOf(r) });
	const picture = h("div", { class: "recap-picture" }, img);
	image.then((blob) => {
		img.onload = () => URL.revokeObjectURL(img.src);
		img.src = URL.createObjectURL(blob);
	}, () => picture.remove());
	const act = (label, run) => h("button", { type: "button", class: "btn", onclick: () => run().catch((e) => toast(e.message)) }, label);
	const canCopy = window.ClipboardItem && navigator.clipboard?.write;
	return h("section", { class:"recap",id:"recap",tabindex:-1 },
		h("h2",null,"Recap"),
		h("div", { class: "recap-actions" },
			copyButton("Copy text", async () => text, "Recap copied", "btn primary"),
			canCopy && act("Copy image", async () => {
				try { await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]); }
				catch { throw new Error("Use Save image to download the recap."); }
				toast("Image copied");
			}),
			act("Save image", async () => saveBlob(await image, `${slug(c.title)}-${slug(who(r) || "recap")}.png`))),
		picture,
		h("details",null,h("summary",null,"Text preview"),h("pre",null,text)));
};
