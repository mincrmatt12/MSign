import {projectPackageJson, installedPackageJson} from './packages.js'

// Replace all the NPM deps with versions pulled from esm.sh

const runtimeDeps = Object.keys(projectPackageJson.dependencies);
const packageOf = (id) => id.match(/^(@[^/]+\/)?[^/.][^/]*/)?.[0];

// Single CDN url + remaining child deps to care about for a package.
function esmImport(specifier) {
	const name = packageOf(specifier);
	const subpath = specifier.slice(name.length);
	const {version, peerDependencies = {}} = installedPackageJson(name);
	// this filters out stuff that is technically "necessary" (like the
	// js for bootstrap) but which we dont actually depend on
	const peers = Object.keys(peerDependencies).filter((dep) => runtimeDeps.includes(dep)); 
	const external = subpath ? [...peers, name] : peers;

	const url = `https://esm.sh/${name}@${version}${subpath}?bundle` + (external.length ? `&external=${external.join(",")}` : "");
	return {url, external};
}

// Produce the actual importmap from a list of package/versions to use.
function importMap(specifiers) {
	const imports = {};
	for (const specifier of specifiers) {
		if (specifier in imports) continue;

		const {url, external} = esmImport(specifier);
		imports[specifier] = url;
		specifiers.push(...external);
	}
	return imports;
}

export default function esmImportMap() {
	return {
		name: "esm-import-map",
		apply: "build",
		config() {
			return {build: {rolldownOptions: {external: (id) => runtimeDeps.includes(packageOf(id))}}};
		},
		transformIndexHtml: {
			// after bundling, so we know what the page's script imports
			order: "post",
			handler(_, {chunk, bundle}) {
				const imports = importMap([...chunk.imports, ...chunk.dynamicImports].filter((id) => !(id in bundle)));

				return [
					{
						tag: "script",
						attrs: {type: "importmap"},
						children: JSON.stringify({imports}),
						injectTo: "head-prepend",
					},
					// fetched up front, in parallel with the page's own (slow) files
					...Object.values(imports).map((url) => ({
						tag: "link",
						attrs: {rel: "modulepreload", href: url, crossorigin: true},
						injectTo: "head",
					})),
				];
			},
		},
	};
}
