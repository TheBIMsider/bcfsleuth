// Fails if a self-hosted library in V02/libs/ does not match the hash recorded
// in manifest.json, or if the folder or the app page holds something unrecorded.
// Usage: node .github/scripts/check-libs.mjs
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const APP = new URL('../../V02/', import.meta.url);
const LIBS = new URL('libs/', APP);
const MANIFEST = 'manifest.json';
const REQUIRED_FIELDS = [
  'name',
  'version',
  'file',
  'source',
  'sha512',
  'license',
  'licenseFile',
];

// Comments are matched too, so that a commented-out <script> is skipped
const COMMENT_OR_SCRIPT_SRC =
  /<!--[\s\S]*?-->|<script\b[^>]*?\ssrc\s*=\s*["']([^"']*)["']/gi;

const problems = [];

/**
 * Check one manifest entry against the files on disk
 * @param {Object} entry - Library record from manifest.json
 */
function checkEntry(entry) {
  const missing = REQUIRED_FIELDS.filter((field) => !entry[field]);
  if (missing.length > 0) {
    problems.push(`${entry.name ?? 'unnamed entry'}: missing ${missing.join(', ')}`);
    return;
  }
  if (!existsSync(new URL(entry.licenseFile, LIBS))) {
    problems.push(`${entry.name}: license file not found: ${entry.licenseFile}`);
  }

  const path = new URL(entry.file, LIBS);
  if (!existsSync(path)) {
    problems.push(`${entry.name}: file not found: ${entry.file}`);
    return;
  }
  const actual = createHash('sha512').update(readFileSync(path)).digest('base64');
  if (actual !== entry.sha512) {
    problems.push(`${entry.file}: hash does not match the manifest, found ${actual}`);
  }
}

/**
 * Reject anything in V02/libs/ that the manifest does not account for
 * @param {Object[]} libraries - Records from manifest.json
 */
function checkFolder(libraries) {
  const recorded = new Set([MANIFEST]);
  for (const { file, licenseFile } of libraries) {
    recorded.add(file);
    recorded.add(licenseFile);
  }

  for (const item of readdirSync(LIBS, { withFileTypes: true })) {
    if (!item.isFile() || !recorded.has(item.name)) {
      problems.push(`V02/libs/${item.name}: not recorded in ${MANIFEST}`);
    }
  }
}

/**
 * Every script the app page loads from libs/ must be a recorded library
 * @param {Object[]} libraries - Records from manifest.json
 */
function checkPage(libraries) {
  const recorded = new Set(libraries.map(({ file }) => new URL(file, LIBS).href));
  const html = readFileSync(new URL('index.html', APP), 'utf8');

  for (const [, src] of html.matchAll(COMMENT_OR_SCRIPT_SRC)) {
    if (src === undefined) continue; // a comment
    const url = new URL(src, APP).href;
    if (url.startsWith(LIBS.href) && !recorded.has(url)) {
      problems.push(`V02/index.html: loads a library that is not recorded: ${src}`);
    }
  }
}

const { libraries } = JSON.parse(readFileSync(new URL(MANIFEST, LIBS), 'utf8'));

// An empty manifest means nothing is being checked
if (!libraries?.length) {
  problems.push(`No libraries listed in ${MANIFEST}`);
} else {
  libraries.forEach(checkEntry);
  checkFolder(libraries);
  checkPage(libraries);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nLibrary check failed: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`Library check passed: ${libraries.length} libraries`);
