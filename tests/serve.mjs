// node tests/serve.mjs [port] [--real]   Serves docs/ at /gm-challenges/, as GitHub Pages does.
// Without --real, /data and /leagues come from tests/fixtures.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const DOCS = fileURLToPath(new URL("../docs", import.meta.url)), FIX = fileURLToPath(new URL("fixtures", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".gz": "application/gzip", ".jpg": "image/jpeg" };
export const serve = ({ port = 0, real = false } = {}) => new Promise((done) => {
	const server = createServer(async (req, res) => {
		const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
		if (!path.startsWith("/gm-challenges/")) return res.writeHead(404).end();
		const rel = normalize(path.slice("/gm-challenges/".length) || "index.html");
		if (rel.startsWith("..") || rel.startsWith(sep)) return res.writeHead(403).end();
		try {
			const body = await readFile(join(!real && /^(data|leagues)[\\/]/.test(rel) ? FIX : DOCS, rel));
			res.writeHead(200, { "access-control-allow-origin": "*", "content-type": TYPES[extname(rel)] ?? "application/octet-stream" }).end(body);
		} catch {
			if (rel === normalize("data/photos.json")) return res.writeHead(200, { "content-type": "application/json" }).end("{}");
			res.writeHead(404).end();
		}
	});
	server.listen(port, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}/gm-challenges/`, close: () => server.close() }));
});
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
	const { url } = await serve({ port: Number(process.argv[2]) || 0, real: process.argv.includes("--real") });
	console.log(url);
}
