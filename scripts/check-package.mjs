import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { findRelativeReadmeLinks } from './repo-guards.mjs';

const execFileAsync = promisify(execFile);
const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
if (Object.hasOwn(packageJson, 'gitHead')) {
  throw new Error(
    'gitHead must be injected into the release artifact, not committed to package.json.'
  );
}
if (packageJson.packageManager !== 'npm@12.2.3') {
  throw new Error('packageManager must pin the contributor and release toolchain to npm 12.2.3.');
}
const { stdout } = await execFileAsync(
  process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['pack', '--dry-run', '--json', '--ignore-scripts'],
  { maxBuffer: 10 * 1024 * 1024 }
);
const parsedPackResult = JSON.parse(stdout);
const packResults = Array.isArray(parsedPackResult)
  ? parsedPackResult
  : Object.values(parsedPackResult);
if (packResults.length !== 1 || !Array.isArray(packResults[0]?.files)) {
  throw new Error('npm pack must return exactly one package with a file manifest.');
}
const [packResult] = packResults;
const files = new Set(packResult.files.map((file) => file.path));
const normalizeDeclaredPath = (declaredPath) => declaredPath.replace(/^\.\//, '');

// A path package.json declares must be package-relative and present in the tarball.
function assertPackedPath(field, declaredPath, what) {
  if (typeof declaredPath !== 'string' || !declaredPath.trim()) {
    throw new Error(`${field} must declare a non-empty package-relative ${what}.`);
  }
  const packedPath = normalizeDeclaredPath(declaredPath.trim());
  if (packedPath.startsWith('../') || packedPath.startsWith('/') || !files.has(packedPath)) {
    throw new Error(`${field} does not resolve to packed file ${packedPath}.`);
  }
}

for (const requiredPath of [
  'CHANGELOG.md',
  'docs/configuration.md',
  'docs/development.md',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE',
  'README.md',
  'dist/index.d.ts',
  'dist/index.js',
  'dist/index.js.map',
  'package.json',
  'public/remoteEntry.js',
]) {
  if (!files.has(requiredPath)) {
    throw new Error(`Packed package is missing ${requiredPath}.`);
  }
}

const expectedDistFiles = new Set(['dist/index.d.ts', 'dist/index.js', 'dist/index.js.map']);
for (const file of files) {
  if (file.startsWith('dist/') && !expectedDistFiles.has(file)) {
    throw new Error(`Packed package contains an unsupported internal build artifact ${file}.`);
  }
}
const rootDeclaration = await readFile('dist/index.d.ts', 'utf8');
if (/\bfrom\s+['"]\.\//.test(rootDeclaration) || /\bimport\(['"]\.\//.test(rootDeclaration)) {
  throw new Error('dist/index.d.ts references an internal declaration that is not exported.');
}

const rootExport = packageJson.exports?.['.'];
const declaredEntrypoints = [
  ['main', packageJson.main],
  ['types', packageJson.types],
  [
    'exports["."].import',
    typeof rootExport === 'object' && rootExport !== null ? rootExport.import : rootExport,
  ],
  [
    'exports["."].types',
    typeof rootExport === 'object' && rootExport !== null ? rootExport.types : undefined,
  ],
];
for (const [field, declaredPath] of declaredEntrypoints) {
  assertPackedPath(field, declaredPath, 'entrypoint');
}

if (![...files].some((file) => /^public\/.+\.mjs$/.test(file))) {
  throw new Error('Packed package is missing the panel JavaScript chunks.');
}
if (![...files].some((file) => /^public\/.+\.css$/.test(file))) {
  throw new Error('Packed package is missing the panel CSS asset.');
}
for (const entry of await readdir('public', { withFileTypes: true })) {
  if (entry.isFile() && !files.has(`public/${entry.name}`)) {
    throw new Error(`Packed package is missing generated panel asset public/${entry.name}.`);
  }
}

const screenshots = packageJson.signalk?.screenshots;
if (!Array.isArray(screenshots) || screenshots.length === 0) {
  throw new Error('signalk.screenshots must list the App Store hero and detail images.');
}
const declaredAssets = [
  ['signalk.appIcon', packageJson.signalk?.appIcon],
  ...screenshots.map((declaredPath, index) => [`signalk.screenshots[${index}]`, declaredPath]),
];
for (const [field, declaredPath] of declaredAssets) {
  assertPackedPath(field, declaredPath, 'asset path');
}

const heroPath = normalizeDeclaredPath(screenshots[0]);
if (heroPath !== 'assets/screenshots/00-admin-hero.png') {
  throw new Error('The current Admin hero must be the first App Store screenshot.');
}
const hero = await readFile(heroPath);
if (
  hero.subarray(1, 4).toString('ascii') !== 'PNG' ||
  hero.readUInt32BE(16) !== 1280 ||
  hero.readUInt32BE(20) !== 800
) {
  throw new Error('The first App Store screenshot must be a 1280 by 800 PNG hero image.');
}
if (hero.byteLength > 500_000) {
  throw new Error('The first App Store screenshot must remain under 500 KB.');
}

for (const file of files) {
  if (
    file.startsWith('src/') ||
    file.startsWith('test/') ||
    file.startsWith('tests/') ||
    file.startsWith('fixtures/') ||
    file.startsWith('docs/superpowers/') ||
    file.startsWith('.tmp/')
  ) {
    throw new Error(`Packed package contains development-only file ${file}.`);
  }
}

if (packageJson.dependencies?.['signalk-nearlcrews-ui']) {
  throw new Error('signalk-nearlcrews-ui must be a bundled development dependency.');
}
// The exact pin, and its match with the installed tree and the built remote,
// are asserted by the shared UI package's own `snui-check-consumer` in
// `npm run check:panel`. The README names the bundled release so a reader does
// not have to open the manifest; reading the pin here is what keeps that
// sentence from going stale on the next re-pin.
const uiPin = packageJson.devDependencies?.['signalk-nearlcrews-ui'];
if (typeof uiPin !== 'string' || uiPin === '') {
  throw new Error('package.json must pin signalk-nearlcrews-ui in devDependencies.');
}
const readme = await readFile('README.md', 'utf8');
if (!readme.includes(`\`signalk-nearlcrews-ui\` ${uiPin}`)) {
  throw new Error(`README.md must name the bundled signalk-nearlcrews-ui ${uiPin}.`);
}
// The Signal K App Store renders README link targets unmodified and rewrites
// only image paths, so a relative link that works on GitHub is dead there.
const relativeLinks = findRelativeReadmeLinks(readme);
if (relativeLinks.length > 0) {
  throw new Error(
    `README.md must use absolute link targets for the App Store: ${relativeLinks
      .map(({ line, target }) => `line ${line} links to "${target}"`)
      .join(', ')}.`
  );
}
// Keep the shipped code on the advertised Node API even when development
// tooling needs newer declarations. Check actual compiler resolution too,
// since a transitive reference could silently load both sets of globals.
const engineFloorMajor = /(\d+)/.exec(packageJson.engines?.node ?? '')?.[1];
const runtimeTypes = packageJson.devDependencies?.['@runtime-types/node'];
if (!engineFloorMajor || !runtimeTypes?.startsWith(`npm:@types/node@^${engineFloorMajor}.`)) {
  throw new Error('The runtime type alias must target the engines.node major.');
}
const { stdout: typeFiles } = await execFileAsync(process.execPath, [
  'node_modules/typescript/bin/tsc',
  '--listFilesOnly',
]);
const resolved = typeFiles.replaceAll('\\', '/');
if (!resolved.includes('/@runtime-types/node/index.d.ts') || resolved.includes('/@types/node/')) {
  throw new Error(
    'The runtime must compile with only the Node declarations for its minimum version.'
  );
}

console.log(`Packed package passed: ${files.size} files in ${packResult.filename}.`);
