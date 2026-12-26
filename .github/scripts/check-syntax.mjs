// Fails if a JavaScript file or an inline <script> block has a syntax error.
// Code is compiled, never run. Usage: node .github/scripts/check-syntax.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP_DIRS = ['V02', 'Landing', 'Docs'];

// Comments are matched too, so that a commented-out <script> is skipped
const COMMENT_OR_SCRIPT =
  /<!--[\s\S]*?-->|<script\b((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/script\s*>/gi;
const CLASSIC_TYPES = ['', 'text/javascript', 'application/javascript'];

const errors = [];
let fileCount = 0;
let inlineCount = 0;

/**
 * Compile code the way a browser compiles a classic script
 * @param {string} code - JavaScript source
 * @param {string} filename - Path shown in the error
 * @param {number} lineOffset - Lines before the code in its file
 */
function compile(code, filename, lineOffset = 0) {
  try {
    new vm.Script(code, { filename, lineOffset });
  } catch (error) {
    const location = error.stack.split('\n')[0];
    errors.push(`${location}: ${error.message}`);
  }
}

/**
 * Compile every inline script block in an HTML file
 * @param {string} html - HTML source
 * @param {string} filename - Path shown in errors
 */
function checkInlineScripts(html, filename) {
  for (const match of html.matchAll(COMMENT_OR_SCRIPT)) {
    const [block, attributes, code] = match;
    if (block.startsWith('<!--') || /\ssrc\s*=/i.test(attributes)) continue;

    const type = /\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attributes)?.[1] ?? '';
    const tagLine = html.slice(0, match.index).split('\n').length;
    if (type.toLowerCase() === 'module') {
      errors.push(`${filename}:${tagLine}: inline module scripts are not checked yet`);
      continue;
    }
    if (!CLASSIC_TYPES.includes(type.toLowerCase())) continue; // data, not code

    inlineCount++;
    compile(code, filename, tagLine - 1);
  }

  if (/<script\b/i.test(html.replace(COMMENT_OR_SCRIPT, ''))) {
    errors.push(`${filename}: a <script> tag has no closing </script>`);
  }
}

for (const dir of APP_DIRS) {
  for (const entry of readdirSync(join(ROOT, dir), { recursive: true })) {
    const path = join(ROOT, dir, entry);
    const name = relative(ROOT, path).replaceAll('\\', '/');

    if (/\.js$/i.test(entry)) {
      fileCount++;
      compile(readFileSync(path, 'utf8'), name);
    } else if (/\.html$/i.test(entry)) {
      checkInlineScripts(readFileSync(path, 'utf8'), name);
    }
  }
}

// Finding nothing means the folders moved and nothing is being checked
if (fileCount === 0 || inlineCount === 0) {
  errors.push('No JavaScript files or no inline scripts found; check APP_DIRS');
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`\nSyntax check failed: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`Syntax check passed: ${fileCount} files, ${inlineCount} inline scripts`);
