// Fails if a self-hosted library in V02/libs/manifest.json has a known security
// advisory, or if V02/index.html loads a script from another server, which this
// check would not cover.
// Asks the OSV database; only library names and versions are sent.
// Usage: node .github/scripts/check-advisories.mjs
import { readFileSync } from 'node:fs';

const INDEX = new URL('../../V02/index.html', import.meta.url);
const MANIFEST = new URL('../../V02/libs/manifest.json', import.meta.url);
const OSV_QUERY ='https://api.osv.dev/v1/query';

// Comments are matched too, so that a commented-out <script> is skipped
const COMMENT_OR_SCRIPT_SRC =
  /<!--[\s\S]*?-->|<script\b[^>]*?\ssrc\s*=\s*["']([^"']*)["']/gi;

/**
 * Find the scripts the app page loads from another server
 * @param {string} html - Source of V02/index.html
 * @returns {string[]} Their URLs
 */
function findExternalScripts(html) {
  return [...html.matchAll(COMMENT_OR_SCRIPT_SRC)]
    .map(([, src]) => src)
    .filter((src) => src && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src));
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

const external = findExternalScripts(readFileSync(INDEX, 'utf8'));
const { libraries } = JSON.parse(readFileSync(MANIFEST, 'utf8'));
let failed = false;

for (const src of external) {
  console.error(`V02/index.html loads a script from another server: ${src}`);
  failed = true;
}
if (libraries.length === 0) {
  console.error('No libraries found in V02/libs/manifest.json');
  failed = true;
}

for (const library of libraries) {
  if (report(library, await findAdvisories(library))) failed = true;
}

if (failed) process.exitCode = 1;
