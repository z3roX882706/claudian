#!/usr/bin/env node
/**
 * deploy-to-vault.mjs
 *
 * Copies the built plugin artifacts (main.js, styles.css, manifest.json)
 * from the repo root into the deployed Claudian plugin folder in the
 * Obsidian vault, backing up the currently-deployed files first.
 *
 * This is LOCAL fork tooling (not part of upstream). It exists so that
 * `npm run deploy` is a one-step, safe replacement for hand-copying the
 * bundle into the vault -- the drift-prevention half of the workflow.
 *
 * Target folder resolution (first match wins):
 *   1. OBSIDIAN_PLUGIN_DIR      -> absolute path to the plugin folder
 *   2. OBSIDIAN_VAULT           -> <vault>/.obsidian/plugins/realclaudian
 * Set either in .env.local (gitignored). See MAINTAINING.md.
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
} from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ARTIFACTS = ['main.js', 'styles.css', 'manifest.json'];
const PLUGIN_FOLDER_NAME = 'realclaudian';

// --- Load .env.local (same minimal parser as esbuild.config.mjs) ---------
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf-8').split('\n')) {
    const match = line.match(/^([^=]+)=["']?(.+?)["']?$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2];
    }
  }
}

// --- Resolve the target plugin folder ------------------------------------
function resolvePluginDir() {
  if (process.env.OBSIDIAN_PLUGIN_DIR) {
    return process.env.OBSIDIAN_PLUGIN_DIR;
  }
  if (process.env.OBSIDIAN_VAULT) {
    return path.join(
      process.env.OBSIDIAN_VAULT,
      '.obsidian',
      'plugins',
      PLUGIN_FOLDER_NAME,
    );
  }
  return null;
}

const pluginDir = resolvePluginDir();
if (!pluginDir) {
  console.error(
    '[deploy] No target set. Add OBSIDIAN_PLUGIN_DIR (absolute path to the\n' +
    '         realclaudian plugin folder) or OBSIDIAN_VAULT to .env.local.\n' +
    '         See MAINTAINING.md.',
  );
  process.exit(1);
}

if (!existsSync(pluginDir)) {
  console.error(`[deploy] Target folder does not exist:\n         ${pluginDir}`);
  process.exit(1);
}

// --- Verify build artifacts are present ----------------------------------
const missing = ARTIFACTS.filter((f) => !existsSync(path.join(ROOT, f)));
if (missing.length > 0) {
  console.error(
    `[deploy] Missing build artifact(s): ${missing.join(', ')}\n` +
    '         Run `npm run build` first (or use `npm run ship`).',
  );
  process.exit(1);
}

// --- Back up currently-deployed files ------------------------------------
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const stamp =
  `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
  `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`; // YYYYMMDD-HHMMSS
const backupDir = path.join(pluginDir, '.deploy-backups', stamp);
let backedUp = 0;
for (const file of ARTIFACTS) {
  const current = path.join(pluginDir, file);
  if (existsSync(current)) {
    if (backedUp === 0) mkdirSync(backupDir, { recursive: true });
    copyFileSync(current, path.join(backupDir, file));
    backedUp += 1;
  }
}
if (backedUp > 0) {
  console.log(`[deploy] Backed up ${backedUp} existing file(s) -> ${path.join('.deploy-backups', stamp)}`);
}

// --- Deploy --------------------------------------------------------------
for (const file of ARTIFACTS) {
  copyFileSync(path.join(ROOT, file), path.join(pluginDir, file));
}
console.log(`[deploy] Copied ${ARTIFACTS.join(', ')} -> ${pluginDir}`);
console.log('[deploy] Done. Reload the plugin in Obsidian (disable/enable Claudian, or restart) to activate.');
