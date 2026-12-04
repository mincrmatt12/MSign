import {resolve} from 'path'
import {readFileSync} from 'fs'

const projectDir = resolve(import.meta.dirname, "..");
export const projectPackageJson = JSON.parse(readFileSync(resolve(projectDir, "package.json")));

export function pathInInstalledPackage(name, ...path) {
    return resolve(projectDir, "node_modules", name, ...path);
}
export function installedPackageJson(name) {
    return JSON.parse(readFileSync(pathInInstalledPackage(name, "package.json")));
}
