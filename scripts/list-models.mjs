#!/usr/bin/env node
/**
 * Lists the Claude models currently available to this account.
 *
 * Reads the OAuth token from ~/.claude/.credentials.json (written by the
 * Claude Code CLI login) and queries the Anthropic models endpoint.
 * Local fork tooling; not part of upstream Claudian.
 *
 * Usage: npm run models
 */

import { readFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const credentialsPath = join(homedir(), '.claude', '.credentials.json');

let token;
try {
  token = JSON.parse(readFileSync(credentialsPath, 'utf8')).claudeAiOauth.accessToken;
} catch {
  console.error(`Could not read OAuth token from ${credentialsPath}`);
  console.error('Log in with the Claude Code CLI first (run `claude`), then retry.');
  process.exit(1);
}

const response = await fetch('https://api.anthropic.com/v1/models?limit=100', {
  headers: {
    Authorization: `Bearer ${token}`,
    'anthropic-version': '2023-06-01',
    'anthropic-beta': 'oauth-2025-04-20',
  },
});

if (!response.ok) {
  console.error(`Models request failed: HTTP ${response.status}`);
  console.error((await response.text()).slice(0, 400));
  process.exit(1);
}

const { data } = await response.json();
const width = Math.max(...data.map((model) => model.id.length));
for (const model of data) {
  console.log(`${model.id.padEnd(width)}  ${model.display_name}`);
}
