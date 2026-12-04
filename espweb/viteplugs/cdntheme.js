import {readFileSync} from 'fs'
import {createHash} from 'crypto'
import {installedPackageJson, pathInInstalledPackage} from './packages.js'
import cssDelta from './cssdelta.js'

// Sets up an alias such that 'bootswatch-theme' resolves to the correct bootswatch theme dist dir, checks
// to ensure we can find the corresponding version on a CDN and then rigs up the css deltaifier to diff
// that to produce the css we actually toss onto the SD.

export default function cdnTheme({theme, stylesheet = "/css/boot.scss"}) {
	const themeDir = pathInInstalledPackage("bootswatch", "dist", theme);
	const themeCss = `${themeDir}/bootstrap.min.css`;
	const version = (name) => installedPackageJson(name).version;

	return {
		name: "cdn-theme",
		config(_, {command}) {
			return {
				resolve: {alias: {"bootswatch-theme": themeDir}},
				css: {postcss: {plugins: command === "build" ? [cssDelta({baseline: themeCss})] : []}},
			};
		},
		configResolved({command}) {
			if (command !== "build") return;

			const themeBootstrap = readFileSync(themeCss, "utf8").match(/Bootstrap\s+v(\S+)/)[1];
			if (themeBootstrap !== version("bootstrap")) {
				throw new Error(`bootswatch ${version("bootswatch")} is built from bootstrap ${themeBootstrap}, ` +
					`but bootstrap ${version("bootstrap")} is installed: pin bootstrap to ${themeBootstrap}`);
			}
		},
		transformIndexHtml: {
			// before vite replaces our stylesheet's link, so the theme ends up just ahead of it
			order: "pre",
			handler(html, {server}) {
				if (server) return;

				const ours = `<link rel="stylesheet" href="${stylesheet}">`;
				if (!html.includes(ours)) throw new Error(`cdn-theme: expected ${ours} in the page`);

				// jsdelivr serves the npm file as-is, so the integrity hash pins it to what we diffed against.
				const href = `https://cdn.jsdelivr.net/npm/bootswatch@${version("bootswatch")}/dist/${theme}/bootstrap.min.css`;
				const integrity = "sha384-" + createHash("sha384").update(readFileSync(themeCss)).digest("base64");

				return html.replace(ours, `<link rel="stylesheet" href="${href}" integrity="${integrity}" crossorigin="anonymous">\n\t\t${ours}`);
			},
		},
	};
}
