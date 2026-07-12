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
