// Compact text for links and backup codes: JSON -> deflate -> base64url.
const toB64 = (bytes) => {
	let s = "";
	for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (text) => {
	const s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
	return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

export const encode = async (value) => {
	const stream = new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
	return toB64(new Uint8Array(await new Response(stream).arrayBuffer()));
};

// maxBytes stops a tiny link from unpacking into something enormous
export const decode = async (text, maxBytes = 1_000_000) => {
	try {
		if (typeof text !== "string" || !/^[\w-]+$/.test(text) || text.length > maxBytes) throw 0;
		const reader = new Blob([fromB64(text)]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
		const chunks = [];
		let size = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > maxBytes) {
				reader.cancel().catch(() => {});
				throw 0;
			}
			chunks.push(value);
		}
		return JSON.parse(await new Blob(chunks).text());
	} catch {
		throw new Error("This link or code is broken or cut off. Ask for a fresh one and copy all of it.");
	}
};
