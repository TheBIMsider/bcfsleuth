// Fails if a library that V02/index.html loads has a known security advisory.
// Asks the OSV database; only library names and versions are sent.
// Usage: node .github/scripts/check-advisories.mjs
import { readFileSync } from 'node:fs';

const INDEX = new URL('../../V02/index.html', import.meta.url);
const OSV_QUERY = 'https://api.osv.dev/v1/query';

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

const { libraries, unparsed } = findLibraries(readFileSync(INDEX, 'utf8'));
let failed = false;

for (const url of unparsed) {
  console.error(`Cannot read a library and exact version from: ${url}`);
  failed = true;
}
if (libraries.length === 0) {
  console.error('No libraries found in V02/index.html');
  failed = true;
}

for (const library of libraries) {
  const advisories = await findAdvisories(library);
  const label = `${library.name}@${library.version}`;

  if (advisories.length === 0) {
    console.log(`OK    ${label}`);
    continue;
  }
  failed = true;
  console.log(`FAIL  ${label}`);
  for (const { id, summary } of advisories) {
    console.log(`      ${id}: ${summary ?? 'no summary'}`);
    console.log(`      https://osv.dev/vulnerability/${id}`);
  }
}

if (failed) process.exitCode = 1;
