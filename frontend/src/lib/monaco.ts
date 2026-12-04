import loader from "@monaco-editor/loader";

/**
 * Serve Monaco from our own /public instead of the jsdelivr CDN.
 *
 * The default configuration loads Monaco from cdn.jsdelivr.net, which makes
 * the editor depend on a third-party host and trips browser Tracking
 * Prevention (Edge blocks cross-origin storage for the CDN, spamming the
 * console and can prevent the editor from initialising).
 *
 * `frontend/public/monaco/vs` is a copy of `node_modules/monaco-editor/min/vs`;
 * run `npm run sync:monaco` after upgrading monaco-editor.
 *
 * This module must be imported before any <Editor> mounts.
 */
loader.config({
  paths: { vs: "/monaco/vs" },
});
