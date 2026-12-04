import {readFileSync} from 'fs'
import postcss from 'postcss'
import {transform} from 'lightningcss'
import CleanCSS from 'clean-css'
import webref from '@webref/css'

// Reduces our compiled stylesheet to only what differs from a baseline stylesheet (the stock
// theme, which is loaded from a CDN first), so the SD card only has to serve the difference.
//
// Moving a declaration after the whole baseline can change who wins the cascade, e.g.
//
//     .btn { padding: X }   ...   .btn-lg { padding: Y }
//
// if only `.btn` changed, emitting it alone would beat `.btn-lg` for `.btn.btn-lg`. So once a
// property has changed anywhere, every later declaration that could interact with it is kept
// too, which preserves the original relative order of everything that could conflict. This
// over-approximates (it doesn't look at selectors), but that's always safe: it just costs bytes.
//
// Which properties interact comes from the CSS specs (via @webref/css): two declarations
// interact if they set a common longhand, counting a shorthand's reset-only longhands, and
// treating logical and physical longhands (margin-left / margin-inline-start) as one group.

async function loadPropertyGroups() {
	const {properties} = await webref.listAll();
	const byName = new Map(properties.map((p) => [p.name, p]));
	const cache = new Map();

	function longhandGroups(name) {
		if (!cache.has(name)) {
			const def = byName.get(name);
			const sub = [...(def?.longhands ?? []), ...(def?.resetLonghands ?? [])];
			cache.set(name, sub.length
				? new Set(sub.flatMap((s) => [...longhandGroups(s)]))
				: new Set([def?.logicalPropertyGroup ?? name]));
		}
		return cache.get(name);
	}

	return (prop) => {
		if (prop.startsWith("--")) return new Set([prop]);

		// vendor prefixed versions of standard properties behave like them
		const unprefixed = prop.replace(/^-\w+-/, "");
		return longhandGroups(!byName.has(prop) && byName.has(unprefixed) ? unprefixed : prop);
	};
}

// Formatting differences between the two sheets mustn't count as changes, so both are minified
// the same way before comparing. The baseline was minified with clean-css, so it comes out of
// that unchanged, and running ours through it sorts selector lists and spells values the same
// way. lightningcss goes first: newer sass writes computed colours as `rgb(x%, ...)` where the
// sass the theme was built with wrote hex, and only lightningcss converts those (including in
// custom properties).
function normalize(css) {
	const {code} = transform({filename: "delta.css", code: Buffer.from(css), minify: true});
	return postcss.parse(new CleanCSS({level: 1}).minify(code.toString()).styles, {from: undefined});
}

function contextOf(node) {
	const parts = [];
	for (let p = node.parent; p && p.type !== "root"; p = p.parent) {
		parts.unshift(p.type === "atrule" ? `@${p.name} ${p.params}` : p.selector);
	}
	return parts.join(" ");
}

// Vendor-prefixed fallbacks (`position: -webkit-sticky`) are equivalents of something else in
// the sheet; the two builds don't always agree on which ones they include, so they're left out
// of the matching entirely, and only kept if they interact with a change.
const isPrefixed = (decl) => /^-\w+-/.test(decl.prop) || /^-(webkit|moz|ms|o)-/.test(decl.value);

const declKey = (decl) => `${contextOf(decl)} ${decl.prop}`;
const declValue = (decl) => decl.value + (decl.important ? "!important" : "");

// Blocks that replace rather than merge with an earlier definition: keep all or nothing.
const isAtomicBlock = (node) => node.type === "atrule" && /^(-\w+-)?keyframes$|^font-face$/.test(node.name);

function insideAtomicBlock(node) {
	for (let p = node.parent; p; p = p.parent) {
		if (isAtomicBlock(p)) return true;
	}
	return false;
}

function removeEmpty(container) {
	container.each((node) => {
		if (!node.nodes) return;
		removeEmpty(node);
		if (node.nodes.length === 0) node.remove();
	});
}

export async function cssDelta(ours, baseline) {
	const groupsOf = await loadPropertyGroups();
	const base = normalize(baseline);
	ours = normalize(ours);

	// Values of each declaration in the baseline, by occurrence.
	const baseDecls = new Map();
	const baseBlocks = new Set();
	base.walk((node) => {
		if (isAtomicBlock(node)) baseBlocks.add(node.toString());
		else if (node.type === "decl" && !insideAtomicBlock(node) && !isPrefixed(node)) {
			const key = declKey(node);
			if (!baseDecls.has(key)) baseDecls.set(key, []);
			baseDecls.get(key).push(declValue(node));
		}
	});

	const seen = new Map();
	const dirty = new Set();
	const stats = {total: 0, kept: 0, baselineOnly: 0};

	ours.walk((node) => {
		if (node.type === "atrule" && node.name === "import") {
			throw new Error("css-delta: @import must come before the baseline; load it from page.html instead");
		}
		if (isAtomicBlock(node)) {
			if (baseBlocks.has(node.toString())) node.remove();
			return;
		}
		if (node.type !== "decl" || insideAtomicBlock(node)) return;

		const groups = groupsOf(node.prop);
		let unchanged = true;
		let key;

		if (!isPrefixed(node)) {
			key = declKey(node);
			const n = seen.get(key) ?? 0;
			seen.set(key, n + 1);
			unchanged = baseDecls.get(key)?.[n] === declValue(node);
		}

		if (!unchanged && process.env.CSS_DELTA_DEBUG) {
			console.log(`css-delta: changed: ${key}: ${declValue(node)} (was ${baseDecls.get(key)?.[seen.get(key) - 1]})`);
		}

		stats.total++;
		if (unchanged && ![...groups].some((g) => dirty.has(g))) {
			node.remove();
			return;
		}
		for (const g of groups) dirty.add(g);
		stats.kept++;
	});

	removeEmpty(ours);

	for (const [key, values] of baseDecls) {
		const extra = values.slice(seen.get(key) ?? 0);
		if (extra.length && process.env.CSS_DELTA_DEBUG) {
			console.log(`css-delta: baseline only: ${key}: ${extra.join("; ")}`);
		}
		stats.baselineOnly += extra.length;
	}

	return {css: ours.toString(), stats};
}

// PostCSS plugin form, used by vite at build time.
export default function cssDeltaPlugin({baseline, logger = console}) {
	return {
		postcssPlugin: "css-delta",
		async OnceExit(root) {
			const {css, stats} = await cssDelta(root.toString(), readFileSync(baseline, "utf8"));
			logger.info(`css-delta: kept ${stats.kept} of ${stats.total} declarations; ` +
				`${stats.baselineOnly} baseline declarations have no counterpart in ours (they still apply)`);

			root.removeAll();
			root.append(postcss.parse(css, {from: root.source?.input.file}).nodes);
		}
	};
}
cssDeltaPlugin.postcss = true;
