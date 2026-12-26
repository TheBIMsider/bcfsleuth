// Fails if app files mention a host that is not approved, or add a network call.
// BCF data must never leave the browser. This reads text, so it catches mistakes,
// not a URL deliberately built from pieces.
// Usage: node .github/scripts/check-network.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Adding a host here is a privacy decision: say why in the pull request
const APPROVED_HOSTS = new Set([
  // Library CDNs (code is loaded from these)
  'cdnjs.cloudflare.com',
  'unpkg.com',
  'cdn.jsdelivr.net',
  // Links and XML namespaces only
  'github.com',
  'thebimsider.github.io',
  'thebimsider.com',
  'www.bim42.com',
  'www.buildingsmart.org',
  'www.w3.org',
]);

const NETWORK_APIS = [
  ['fetch()', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['EventSource', /\bEventSource\b/],
  ['dynamic import()', /\bimport\s*\(/],
];

// A URL with a scheme, or a protocol-relative URL opening a string or attribute
const URL_PATTERN =
  /(?:\b(?:https?|wss?|ftp):\/\/|(?<=["'`(=])\/\/(?=[\w-]+\.[\w-]))[^\s"'`<>()\\/?#]*/gi;

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP_DIRS = ['V02', 'Landing', 'Docs'];
const APP_FILES = /\.(js|mjs|html|css|svg|json)$/i;
const HASH_PINNED_DIR = 'V02/libs/';
// Data, not code: it has to name the APIs it allows
const MANIFEST = `${HASH_PINNED_DIR}manifest.json`;

/**
 * Get the host a URL would connect to
 * @param {string} url - URL or protocol-relative URL
 * @returns {string} Host name, or the URL itself if it cannot be parsed
 */
function hostOf(url) {
  try {
    return new URL(url, 'https://relative.invalid').hostname;
  } catch {
    return url;
  }
}

/**
 * Get the network APIs the manifest records as reviewed for each library file.
 * An entry counts only for the version it was reviewed against; check-libs.mjs
 * pins that file's bytes by hash.
 * @returns {Map<string, Set<string>>} Allowed API names keyed by file path
 */
function allowedNetworkCalls() {
  const { libraries } = JSON.parse(readFileSync(join(ROOT, MANIFEST), 'utf8'));
  return new Map(
    libraries.map(({ file, version, allowedNetworkCalls: calls = [] }) => [
      `${HASH_PINNED_DIR}${file}`,
      new Set(
        calls
          .filter((call) => call.version === version && call.reason)
          .map((call) => call.api)
      ),
    ])
  );
}

const allowed = allowedNetworkCalls();
const problems = [];
let fileCount = 0;

for (const dir of APP_DIRS) {
  for (const entry of readdirSync(join(ROOT, dir), { recursive: true })) {
    if (!APP_FILES.test(entry)) continue;
    fileCount++;

    const path = join(ROOT, dir, entry);
    const name = relative(ROOT, path).replaceAll('\\', '/');
    // Third-party files are pinned by hash (check-libs.mjs) and carry their own
    // project links and XML namespaces; network calls are still checked
    const checkHosts = !name.startsWith(HASH_PINNED_DIR);

    readFileSync(path, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        const at = `${name}:${index + 1}`;

        for (const [url] of checkHosts ? line.matchAll(URL_PATTERN) : []) {
          const host = hostOf(url);
          if (!APPROVED_HOSTS.has(host)) {
            problems.push(`${at}: host not on the approved list: ${host}`);
          }
        }
        for (const [api, pattern] of name === MANIFEST ? [] : NETWORK_APIS) {
          if (pattern.test(line) && !allowed.get(name)?.has(api)) {
            problems.push(`${at}: network call: ${api}`);
          }
        }
      });
  }
}

if (fileCount === 0) problems.push('No app files found; check APP_DIRS');

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nNetwork check failed: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`Network check passed: ${fileCount} files`);
