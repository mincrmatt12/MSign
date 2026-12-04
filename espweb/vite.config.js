import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {resolve} from 'path'
import {execSync} from 'child_process';
import esmImportMap from './viteplugs/esmimports.js'
import cdnTheme from './viteplugs/cdntheme.js'

export default defineConfig(() => {
	process.env.VITE_MSIGN_GIT_VER = execSync("git describe --tags --always").toString().trim();

	return {
		root: "./src/",
		plugins: [
			react(),
			esmImportMap(),
			cdnTheme({theme: "darkly"}),
			{
				name: "manual-spa",
				configureServer(server) {
					server.middlewares.use(
						(req, _, next) => {
							if (req.url == "/" || (req.url.match(/^\/\w+\/?$/))) req.url = "/page.html";
							next();
						}
					)
				}
			}
		],
		css: {
			preprocessorOptions: {
				scss: {
					// bootstrap 5 still uses @import and friends
					quietDeps: true,
					silenceDeprecations: ["import", "global-builtin", "color-functions", "if-function"],
				}
			},
		},
		build: {
			outDir: "../web/",
			emptyOutDir: true,
			minify: "terser",
			terserOptions: {
				module: true,
				compress: {passes: 2},
				format: {comments: false},
			},
			modulePreload: {polyfill: false},
			rolldownOptions: {
				input: {
					page: resolve(import.meta.dirname, "./src/page.html")
				},
				output: {
					// the ESP only recognizes hex hashes
					hashCharacters: 'hex',
					chunkFileNames: '[name].[hash:16].js',
					assetFileNames: '[name].[hash:16].[ext]',
					entryFileNames: '[name].[hash:16].js',
					// everything we ship goes in page.js
					codeSplitting: false,
				},
			}
		},
		appType: "mpa"
	};
});
