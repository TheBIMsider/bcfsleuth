// Fails if a library the app uses has a known security advisory: those loaded
// from a CDN by V02/index.html, and those self-hosted in V02/libs/manifest.json.
// Asks the OSV database; only library names and versions are sent.
// Usage: node .github/scripts/check-advisories.mjs
import { readFileSync } from 'node:fs';

const INDEX = new URL('../../V02/index.html', import.meta.url);
const MANIFEST = new URL('../../V02/libs/manifest.json', import.meta.url);
const OSV_QUERY ='https://api.osv.dev/v1/query';

// cdnjs names that differ from, or need confirming against, the npm package name.
// A new cdnjs library must be added here, so that it is never skipped silently.
const CDNJS_TO_NPM = {
  jszip: 'jszip',
  xlsx: 'xlsx',
  jspdf: 'jspdf',
  'Chart.js': 'chart.js',
};

const NPM_PATH = /^\/((?:@[^/@]+\/)?[^/@]+)@(\d+\.\d+\.\d+[^/]*)\//;

// How each CDN puts the name and exact version in its path
const CDN_PARSERS = {
  'cdnjs.cloudflare.com': (path) => {
    const match = /^\/ajax\/libs\/([^/]+)\/(\d+\.\d+\.\d+[^/]*)\//.exec(path);
    const name = match && CDNJS_TO_NPM[match[1]];
    return name ? { name, version: match[2] } : null;
  },
  'cdn.jsdelivr.net': (path) =>
    path.startsWith('/npm/') ? CDN_PARSERS['unpkg.com'](path.slice(4)) : null,
  'unpkg.com': (path) => {
    const match = NPM_PATH.exec(path);
    return match ? { name: match[1], version: match[2] } : null;
  },
};

/**
 * Read the libraries from the CDN URLs in the app page
 * @param {string} html - Source of V02/index.html
 * @returns {{libraries: Array<{name: string, version: string}>, unparsed: string[]}}
 */
function findLibraries(html) {
  const libraries = new Map();
  const unparsed = [];

  for (const [url] of html.matchAll(/https?:\/\/[^\s"'`<>()]+/g)) {
    const { hostname, pathname } = new URL(url);
    const isScript = html.includes(`src="${url}"`);
    if (!CDN_PARSERS[hostname] && !isScript) continue; // an ordinary link

    const library = CDN_PARSERS[hostname]?.(pathname);
    if (library) libraries.set(`${library.name}@${library.version}`, library);
    else unparsed.push(url);
  }
  return { libraries: [...libraries.values()], unparsed };
}

/**
 * Ask OSV for the advisories that affect one library version
 * @param {{name: string, version: string}} library - npm name and exact version
 * @returns {Promise<Object[]>} Advisories that have not been withdrawn
 */
async function findAdvisories({ name, version }) {
  const advisories = [];
  let pageToken;

  do {
    const response = await fetch(OSV_QUERY, {
      method: 'POST',
      body: JSON.stringify({
        package: { ecosystem: 'npm', name },
        version,
        page_token: pageToken,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      throw new Error(`OSV answered ${response.status} for ${name}@${version}`);
    }
    const result = await response.json();
    advisories.push(...(result.vulns ?? []));
    pageToken = result.next_page_token;
  } while (pageToken);

  return advisories.filter((advisory) => !advisory.withdrawn);
}

/**
 * Print one library's result. An advisory is accepted only if the manifest
 * lists its ID for this exact version, so it does not carry over on upgrade.
 * @param {{name: string, version: string, acceptedAdvisories?: Object[]}} library
 * @param {Object[]} advisories - Advisories OSV returned for the library
 * @returns {boolean} True if any advisory is not accepted
 */
function report({ name, version, acceptedAdvisories = [] }, advisories) {
  const findAccepted = (id) =>
    acceptedAdvisories.find((item) => item.id === id && item.version === version);
  const open = advisories.filter(({ id }) => !findAccepted(id));

  console.log(`${open.length > 0 ? 'FAIL' : 'OK  '}  ${name}@${version}`);
  for (const { id, summary } of advisories) {
    const accepted = findAccepted(id);
    if (accepted) {
      console.log(`      accepted ${id}: ${accepted.reason}`);
      continue;
    }
    console.log(`      ${id}: ${summary ?? 'no summary'}`);
    console.log(`      https://osv.dev/vulnerability/${id}`);
  }
  return open.length > 0;
}

const { libraries: cdnLibraries, unparsed } = findLibraries(readFileSync(INDEX, 'utf8'));
const selfHosted = JSON.parse(readFileSync(MANIFEST, 'utf8')).libraries;
const libraries = [...selfHosted, ...cdnLibraries];
let failed = false;

for (const url of unparsed) {
  console.error(`Cannot read a library and exact version from: ${url}`);
  failed = true;
}
// Checked separately, so that losing either source is noticed
if (cdnLibraries.length === 0) {
  console.error('No libraries found in V02/index.html');
  failed = true;
}
if (selfHosted.length === 0) {
  console.error('No libraries found in V02/libs/manifest.json');
  failed = true;
}

for (const library of libraries) {
  if (report(library, await findAdvisories(library))) failed = true;
}

if (failed) process.exitCode = 1;
