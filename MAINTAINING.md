# Maintaining this fork

Local notes for keeping this fork close to upstream and deploying it into the
Obsidian vault. Not part of upstream Claudian.

- **upstream**: `YishenTu/claudian` (the real project)
- **origin**: `z3roX882706/claudian` (this fork)

## Branch shape

| Branch | Role |
|--------|------|
| `main` | Pure mirror of `upstream/main`. Never commit here directly. |
| `deploy` | `main` + our minimal patch stack. This is what we build and ship. |
| `pr/*` | One clean branch per change we want to upstream (off `main`). |

The patch stack on `deploy` is intentionally tiny so rebases stay trivial:

- `feat: add configurable approval alert sound` + bundle commit (HITL sound)
- `fix: format Codex approvals from structured actions` (Codex approval labels)
- `chore: adapt HITL sound patch to FeatureHost/mutateSettings API` (keeps the
  HITL patch working against upstream's current API)
- `chore(local): fork deploy tooling and maintenance guide` (this file + the
  deploy script; stays local forever, never upstreamed)
- `chore(local): model listing script and refresh runbook` (`npm run models` +
  the model refresh section below; local forever)
- `fix(claude): send full id for fable tier` (bundled Agent SDK resolves
  haiku/sonnet/opus aliases but not `fable`, so the built-in Fable button sent a
  bare `fable` that 404'd; expands it to `claude-fable-5` at the outbound query
  boundary). Candidate to upstream, or to drop once the bundled SDK learns the
  alias.

When an upstream PR of ours merges, drop the corresponding commit on the next
rebase.

## Update from upstream

```bash
git fetch upstream
git branch -f main upstream/main      # move the mirror forward
git switch deploy
git rebase main                       # replay our small stack
npm run typecheck && npm run test:unit
```

Conflicts here are usually API drift (upstream renamed/moved something our
patch touches). Fix in place, continue the rebase. If a patch is now redundant
(upstream did the same thing), drop that commit.

After a rebase, `deploy` has rewritten history, so push it with
`git push --force-with-lease origin deploy` (and `git push origin main` to
move the mirror). Reinstall dependencies if upstream bumped them:
`npm ci --ignore-scripts`, then run `node scripts/postinstall.mjs` manually
(the flag blocks third-party preinstall/postinstall hooks; see the npm supply
chain notes in the vault's `AGENT.md`).

Expect a stable set of Windows-only test failures in the full suite (path
handling, subprocess spawn). Before blaming the patch stack, run the same
suite on a detached `upstream/main` checkout: if the failure count matches,
it is upstream noise (67/6877 as of 2.0.41).

## Model refresh (new Anthropic model drops)

Since upstream 2.0.41 the Claude model picker is tier-based (Haiku / Sonnet /
Opus / Fable, see `src/providers/claude/modelTiers.ts`). The plugin sends the
tier alias to the Claude Code CLI, which resolves it to a concrete model, so a
new version inside an existing family usually needs **no plugin patch at all**.
The refresh loop:

1. **List what the account can use** (reads the CLI's OAuth token from
   `~/.claude/.credentials.json`):

   ```bash
   npm run models
   ```

2. **Check what a CLI alias actually resolves to** (uses a little quota):

   ```bash
   claude -p "Reply with exactly: ok" --model opus --output-format json
   # inspect the .modelUsage keys in the JSON output
   ```

3. **If the CLI alias lags behind a new release**, pin the tier through an
   environment override in Claudian's settings (environment variables
   section), for example:

   ```
   ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-5
   ```

   Each tier has such a key: `ANTHROPIC_DEFAULT_HAIKU_MODEL`,
   `..._SONNET_MODEL`, `..._OPUS_MODEL`, `..._FABLE_MODEL`. Remove the
   override once the CLI alias catches up. Always pin with the **full API ID**
   (`claude-opus-5`), never an invented short alias; only the CLI's built-in
   tier aliases resolve (the 2026-07-08 `fable` model_not_found lesson).

   **Gotcha (learned 2026-07-28):** tier aliases only work if the *bundled*
   Agent SDK knows them, and it lags the standalone CLI. `haiku`/`sonnet`/`opus`
   resolve; `fable` did not, so the built-in Fable button 404'd even though
   `claude -p --model fable` worked at the CLI. Two tells that you're looking at
   this class of bug: (a) `npm run models` lists the model and a bare
   `claude -p --model <alias>` resolves it, but (b) the plugin still errors. The
   fix is to send the **full ID** for that tier (see the `fix(claude): send full
   id for fable tier` patch), not to chase env vars. General rule, reaffirmed:
   full IDs bypass alias resolution and always work; aliases are only as current
   as the bundled SDK.

4. **If a genuinely new model family appears** (a fifth tier), first check
   whether upstream already added it (`git fetch upstream`, then diff
   `modelTiers.ts`). If yes, just do "Update from upstream" above. If not,
   add a tier definition to `CLAUDE_MODEL_TIER_DEFINITIONS` as a patch commit
   on `deploy` and consider offering it upstream.

## Build and deploy to the vault

```bash
npm run ship        # = build + deploy in one step
# or separately:
npm run build
npm run deploy
```

`npm run deploy` (see `scripts/deploy-to-vault.mjs`) backs up the currently
deployed `main.js` / `styles.css` / `manifest.json` into
`<plugin>/.deploy-backups/<timestamp>/`, then copies the fresh build in.
**Reload the plugin in Obsidian afterwards** (disable/enable Claudian, or
restart) to activate.

### Configure the target (`.env.local`, gitignored)

Set one of these so the deploy script knows where the vault plugin folder is:

```
# Preferred: absolute path to the deployed plugin folder
OBSIDIAN_PLUGIN_DIR="C:/Users/you/.../Obsidian Vault/.obsidian/plugins/realclaudian"

# Or point at the vault root; the script appends /.obsidian/plugins/realclaudian
OBSIDIAN_VAULT="C:/Users/you/.../Obsidian Vault"
```

Note: the deployed plugin folder is `realclaudian` (matches the manifest id),
which is why we deploy with this script rather than esbuild's dev auto-copy
(that targets a folder literally named `claudian`).

## Upstreaming a change

```bash
git switch main
git switch -c pr/<short-name>
git cherry-pick <commit>          # the isolated change, based on main
npm run typecheck && npm run test:unit
git push -u origin pr/<short-name>
```

Then open a PR from `z3roX882706:pr/<short-name>` into `YishenTu:main`.
