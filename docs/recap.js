// A short recap of a run to paste into a chat, and the same thing as a plain picture.
import { logoURL } from "./art.js";
import { fixed, h, plural, record, seasonName } from "./dom.js";
import { MAX } from "./lib/score.js";
import { finishLabel } from "./playoffs.js";
import { ROOT, copyButton, saveBlob, slug, toast } from "./site.js";
import { colors } from "./sheet.js";

const FONT = "Arial, sans-serif";
const isTitle = (s) => s.playoffRoundsWon >= s.numPlayoffRounds;
const totals = (r) => {
	const sum = (k) => r.run.seasons.reduce((n, s) => n + (s[k] ?? 0), 0);
	const won = r.run.seasons.filter(isTitle).length;
	return [record({ won: sum("won"), lost: sum("lost"), otl: sum("otl"), tied: sum("tied") }),
		won > 0 && plural(won, "title"), r.fired && "fired"].filter(Boolean).join(", ");
};
const versus = (r, par) => {
	if (par === null) return "";
	const gap = Math.round((r.total - par) * 10) / 10;
	return gap ? `${fixed(Math.abs(gap))} ${gap > 0 ? "above" : "below"} the computer` : "level with the computer";
};
const lower = (t) => t[0].toLowerCase() + t.slice(1);
const who = (r) => r.name && r.name !== "No name" ? r.name : "";

export const recapText = (c, r, par, practice) => [
	`${c.title} (${seasonName(c.firstSeason)} ${c.team})`,
	`${who(r) ? who(r) + ": " : ""}${fixed(r.total)} out of 100${par === null ? "" : ", " + versus(r, par)}${practice ? " (unofficial)" : ""}`,
	"",
	...r.run.seasons.map((s) => `${seasonName(s.season)}: ${record(s)}, ${lower(finishLabel(s))}`),
	"",
	`Total: ${totals(r)}`,
	...(c.custom ? [] : [`Challenge: ${ROOT}#/challenge/${c.id}`]),
].join("\n");

const WIDTH = 1000, ROW = 44, TOP = 190;
const heightOf = (r) => TOP + ROW * (Math.max(r.run.seasons.length, Object.keys(MAX).length) + 1) + 72;

const loadLogo = async (c) => {
	const src = logoURL(c);
	if (!src) return null;
	const img = new Image();
	img.crossOrigin = "anonymous";
	img.src = src;
	try { await img.decode(); return img; } catch { return null; }
};

export const recapImage = async (c, r, par, practice) => {
	const seasons = r.run.seasons, W = WIDTH, H = heightOf(r), M = 40;
	const cats = Object.entries(r.categories);
	const logo = await loadLogo(c);
	const canvas = h("canvas", { width: W, height: H });
	const x = canvas.getContext("2d");
	const text = (t, px, py, size, { bold, align = "left", color = "#111", max } = {}) => {
		x.fillStyle = color;
		x.textAlign = align;
		do x.font = `${bold ? "bold " : ""}${size}px ${FONT}`;
		while (max && x.measureText(t).width > max && --size > 14);
		x.fillText(t, px, py, max);
	};
	const line = (y, color = "#ccc", height = 1) => { x.fillStyle = color; x.fillRect(M, y, W - 2 * M, height); };
	x.fillStyle = "#fff";
	x.fillRect(0, 0, W, H);
	let left = M;
	if (logo) {
		const k = Math.min(100 / logo.naturalWidth, 100 / logo.naturalHeight);
		x.drawImage(logo, M + 50 - logo.naturalWidth * k / 2, 80 - logo.naturalHeight * k / 2, logo.naturalWidth * k, logo.naturalHeight * k);
		left += 122;
	}
	text(c.title, left, 68, 36, { bold: true, max: 690 - left });
	text(`${seasonName(c.firstSeason)} ${c.team}`, left, 98, 20, { color: "#444", max: 690 - left });
	text([who(r), practice && "Unofficial"].filter(Boolean).join(" · "), left, 130, 22, { bold: true, max: 690 - left });
	text(fixed(r.total), W - M, 92, 72, { bold: true, align: "right" });
	text(["out of 100", versus(r, par)].filter(Boolean).join(", "), W - M, 128, 18, { color: "#444", align: "right", max: 300 });
	line(152, "#111", 3);
	const MID = 610;
	const rowY = (i) => TOP + i * ROW;
	text("Season", M, rowY(0), 16, { color: "#555" });
	text("Record", 180, rowY(0), 16, { color: "#555" });
	text("Playoffs", 300, rowY(0), 16, { color: "#555" });
	text("Points", MID, rowY(0), 16, { color: "#555" });
	seasons.forEach((s, i) => {
		const y = rowY(i + 1), bold = isTitle(s);
		text(seasonName(s.season), M, y, 21, { bold });
		text(record(s), 180, y, 21, { bold });
		text(finishLabel(s), 300, y, 21, { bold, max: 270 });
	});
	cats.forEach(([k, cat], i) => {
		const y = rowY(i + 1);
		x.fillStyle = colors[k];
		x.fillRect(MID, y - 14, 12, 12);
		text(cat.label, MID + 22, y, 21, { max: 190 });
		text(`${fixed(cat.points)} / ${MAX[k]}`, W - M, y, 21, { align: "right" });
	});
	line(H - 62);
	text(totals(r), M, H - 26, 20, { bold: true });
	text("GM Challenges", W - M, H - 26, 18, { align: "right", color: "#444" });
	return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Image unavailable")), "image/png"));
};

export const recapBox = (c, r, par, practice) => {
	const text = recapText(c, r, par, practice);
	const image = recapImage(c, r, par, practice);
	const img = h("img", { alt: "Recap picture with the same details", width: WIDTH, height: heightOf(r) });
	const picture = h("div", { class: "recap-picture" }, img);
	image.then((blob) => { img.src = URL.createObjectURL(blob); }, () => picture.remove());
	const act = (label, run) => h("button", { type: "button", class: "btn", onclick: () => run().catch((e) => toast(e.message)) }, label);
	const canCopy = window.ClipboardItem && navigator.clipboard?.write;
	return h("section", { class: "recap" }, h("h2", null, "Recap"),
		h("div", { class: "recap-text" }, h("pre", null, text), copyButton("Copy text", async () => text, "Recap copied", "btn primary")),
		h("div", { class: "recap-image" }, picture, h("div", { class: "recap-actions" },
			canCopy && act("Copy image", async () => {
				try { await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]); } catch { throw new Error("Couldn't copy the image. Use Save image."); }
				toast("Image copied");
			}),
			act("Save image", async () => saveBlob(await image, `${slug(c.title)}-${slug(who(r) || "recap")}.png`)))));
};
