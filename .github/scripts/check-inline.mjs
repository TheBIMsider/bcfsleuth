// Fails if the app adds inline script, which its Content Security Policy blocks,
// or loosens that policy. This reads text, so it catches mistakes, not markup
// deliberately built from pieces.
// Usage: node .github/scripts/check-inline.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// Landing and Docs have no such policy
const APP_DIR = 'V02';
const HASH_PINNED_DIR = 'V02/libs/';
const POLICY_PAGE = 'V02/index.html';
const BANNED_SOURCES = ["'unsafe-inline'", "'unsafe-eval'"];

// A tag and its attributes; quoted values may contain ">"
const TAG = /<([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
const ATTRIBUTE = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const JAVASCRIPT_URL = /["'`=]\s*javascript\s*:/i;

// Markup and attributes written inside JavaScript. "element.onclick = fn" is
// allowed by the policy, so a handler must look like an attribute: no dot before
// it, and no space before "=" unless it sits inside a tag.
const JS_PATTERNS = [
  ['inline handler', /(?<![\w.$-])on[a-z]+=(?!=)/i],
  ['inline handler', /<[a-z][^<>]*\son[a-z]+\s*=/i],
  ['inline handler', /setAttribute\(\s*["'`]on/i],
  ['inline script', /<script\b(?![^<>]*\ssrc\s*=)/i],
  ['javascript: URL', JAVASCRIPT_URL],
];

const problems = [];
let fileCount = 0;
let policyCount = 0;

/**
 * Get a tag's attributes
 * @param {string} source - Text between the tag name and ">"
 * @returns {Map<string, string>} Values keyed by lowercase attribute name
 */
function attributesOf(source) {
  return new Map(
    [...source.matchAll(ATTRIBUTE)].map(([, name, double, single, bare]) => [
      name.toLowerCase(),
      double ?? single ?? bare ?? '',
    ])
  );
}

/**
 * Check that a policy names script sources and allows no inline or eval code
 * @param {string} policy - Content of the CSP meta tag
 * @param {string} at - Location shown in errors
 */
function checkPolicy(policy, at) {
  const scriptDirectives = policy
    .split(';')
    .map((directive) => directive.trim().toLowerCase().split(/\s+/))
    .filter(([name]) => name.startsWith('script-src'));

  if (!scriptDirectives.some(([name]) => name === 'script-src')) {
    problems.push(`${at}: the policy has no script-src`);
  }
  for (const [name, ...sources] of scriptDirectives) {
    for (const source of sources.filter((s) => BANNED_SOURCES.includes(s))) {
      problems.push(`${at}: ${name} allows ${source}`);
    }
  }
}

/**
 * Check the tags of an HTML or SVG file
 * @param {string} markup - File contents
 * @param {string} name - Path shown in errors
 */
function checkMarkup(markup, name) {
  // Blank out comments but keep their line breaks, so line numbers stay right
  const source = markup.replace(/<!--[\s\S]*?-->/g, (comment) =>
    comment.replace(/[^\n]/g, ' ')
  );

  for (const match of source.matchAll(TAG)) {
    const tag = match[1].toLowerCase();
    const attributes = attributesOf(match[2]);
    const at = `${name}:${source.slice(0, match.index).split('\n').length}`;

    if (tag === 'script' && !attributes.has('src')) {
      problems.push(`${at}: inline script`);
    }
    for (const [attribute, value] of attributes) {
      if (/^on[a-z]+$/.test(attribute)) {
        problems.push(`${at}: inline handler: ${attribute}`);
      }
      if (/^\s*javascript\s*:/i.test(value)) {
        problems.push(`${at}: javascript: URL in ${attribute}`);
      }
    }
    if (
      tag === 'meta' &&
      attributes.get('http-equiv')?.toLowerCase() === 'content-security-policy'
    ) {
      if (name === POLICY_PAGE) policyCount++;
      checkPolicy(attributes.get('content') ?? '', at);
    }
  }
}

/**
 * Check a JavaScript file, line by line
 * @param {string} code - File contents
 * @param {string} name - Path shown in errors
 */
function checkScript(code, name) {
  code.split('\n').forEach((line, index) => {
    const found = JS_PATTERNS.filter(([, pattern]) => pattern.test(line));
    for (const label of new Set(found.map(([kind]) => kind))) {
      problems.push(`${name}:${index + 1}: ${label}`);
    }
  });
}

for (const entry of readdirSync(join(ROOT, APP_DIR), { recursive: true })) {
  const path = join(ROOT, APP_DIR, entry);
  const name = relative(ROOT, path).replaceAll('\\', '/');
  if (name.startsWith(HASH_PINNED_DIR)) continue;

  if (/\.(html|svg)$/i.test(entry)) {
    fileCount++;
    checkMarkup(readFileSync(path, 'utf8'), name);
  } else if (/\.m?js$/i.test(entry)) {
    fileCount++;
    checkScript(readFileSync(path, 'utf8'), name);
  }
}

if (fileCount === 0) problems.push('No app files found; check APP_DIR');
if (policyCount === 0) {
  problems.push(`${POLICY_PAGE}: no Content-Security-Policy meta tag`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\nInline code check failed: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`Inline code check passed: ${fileCount} files`);
