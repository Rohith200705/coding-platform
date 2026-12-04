/**
 * Copies node_modules/monaco-editor/min/vs into public/monaco/vs so the
 * editor is served from our own origin instead of cdn.jsdelivr.net.
 *
 * Run after upgrading monaco-editor:  npm run sync:monaco
 */
/* eslint-disable @typescript-eslint/no-require-imports -- Node CLI script */
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "node_modules", "monaco-editor", "min", "vs");
const dst = path.join(__dirname, "..", "public", "monaco", "vs");

if (!fs.existsSync(src)) {
  console.error("monaco-editor is not installed (node_modules/monaco-editor/min/vs missing).");
  process.exit(1);
}

fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.cpSync(src, dst, { recursive: true });

const files = fs.readdirSync(dst, { recursive: true }).length;
console.log(`Synced Monaco -> public/monaco/vs (${files} entries).`);
