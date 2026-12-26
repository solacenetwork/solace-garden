# Deployment preparation (8G-D2)

`npm run deploy` prepares an existing accepted production artifact for manual
publication. It uses built-in Node modules only and never builds, stages Git
changes, commits, pushes, pulls, contacts a server or configures hosting.
Use the project's supported Node runtime (Node 24 is used for verification).

| Configuration | Build and verify | Output | Prepare deployment |
| --- | --- | --- | --- |
| Normal (default) | `npm run build` | `dist/` | `npm run deploy` |
| Diagnostic | `npm run build:diagnostic` | `dist-diagnostic/` | `npm run deploy:diagnostic` |

Both commands target the same sibling repository and site. Diagnostic deployment exposes the three investigation tools to visitors. Use it only for an intentional investigation. Return to the normal procedure afterward. Each command checks the selected directory's configuration before synchronization. Neither falls back to the other directory. Both support `-- --dry-run` and `-- --help`.

Preview diagnostics with `npm run preview -- --outDir dist-diagnostic`. Check the Diagnostic Build badge on About and compare the running build ID with the selected artifact. An installed PWA may still run the previous build until its update is accepted.

The script resolves paths from its own location, independently of the current
working directory. Paths cannot be configured through arguments or environment
variables. Clone the private deployment repository before use:

```text
solacenetwork/
├── solace-garden/
│   ├── scripts/deploy.mjs
│   ├── dist/
│   └── dist-diagnostic/
└── solace-garden-www/
    └── .git/
```

Commands:

- `npm run deploy`: validate, synchronize and verify.
- `npm run deploy -- --dry-run`: run the same validation and planning, reporting
  paths, build identity, eligibility, added/replaced/removed files and unchanged
  count. No staging copies, filesystem writes, Git changes or final destination
  verification occur. Success means ready to synchronize.
- `npm run deploy -- --help`: prerequisites, options and publication guidance.

Unsupported arguments fail. Help and successful preparation/dry-run exit zero;
validation, Git, filesystem, integrity or cleanup errors exit nonzero.

## Accepted artifact and repository checks

The source must be the real `solace-garden` application directory and its Git
working-tree root. The selected output directory must be a real directory. Required regular files are
`index.html`, `build-info.json`, `manifest.webmanifest`, `sw.js` and `.htaccess`.
HTML asset references (including generated JavaScript and CSS), the generated
Workbox runtime and service-worker precache references, and manifest icons must resolve to artifact files;
no hashed filename is hardcoded.

The browser freshness service and deployment script share the current metadata
validator. All six properties are required, including `configuration` (`production` or `diagnostic`), nonempty version, production build
ID `YYYYMMDD-HHMMSS-<8 lowercase hex>`, real millisecond UTC timestamp consistent
with the ID, full lowercase Git SHA or null, and boolean dirty state or null.
Deployment additionally requires a full SHA, `gitDirty === false`, successful
current source Git inspection, no staged/unstaged/untracked source changes,
matching current HEAD and matching `package.json` version. A failed Git command
never implies clean status. Development, dirty, unknown-provenance, old-revision
and wrong-version artifacts are rejected. Resolve source changes and explicitly
build and accept a replacement; deployment never rebuilds automatically.
Remote source push status is a procedural requirement, not a network check.

The destination must be the exact real sibling `solace-garden-www`, with its own
real `.git/` directory and matching Git top-level. Its single origin URL must
identify exactly `solacenetwork/solace-garden-www` on GitHub using standard HTTPS,
SCP-style SSH or `ssh://git@github.com/` syntax. Credential-bearing URLs are not
accepted or printed. A freshly cloned empty repository without HEAD is supported.
Staged, unstaged, untracked and unexpected ignored files block preparation;
move or resolve them manually. Git inspection uses `--no-optional-locks`.

## Synchronization and recovery

Traversal uses `lstat` and rejects symlinks, special files and nested `.git`
metadata. Artifact `.git` entries are always rejected. Constructed paths are
bounded to their expected roots. Destination `.git` is excluded from all copy,
delete and inventory operations; the destination root is never removed.

Preparation computes complete sorted file inventories with SHA-256 hashes and
includes empty directories. It stages a full artifact and full previous-content
backup in a private OS temporary directory, verifies both, and repeats preflight
before mutation. It removes obsolete files/directories, handles file/directory
conflicts, creates directories and copies only added/changed files from staging.
Identical files retain their existing contents and modification times. Hidden
files, nested assets and all generated PWA files are included. No destination-only
README or manifest is generated.

Success requires the complete destination file/directory inventory and hashes
to match the artifact, plus a final source-artifact integrity check. If no change
is needed, the command verifies the destination and reports that fact.

Ordinary failures after mutation trigger restoration from the verified backup,
followed by original-inventory verification. Successful recovery is reported as
a failed preparation, never as deployment success. If recovery fails, the error
identifies retained recovery storage and instructs **Do NOT commit or push**.
Close other tools, keep `.git` intact, and restore deployment contents from the
reported `original/` backup before retrying. Retain that backup until restoration
is verified. Temporary staging is removed after success or successful recovery;
cleanup failure also returns nonzero.

This is local recoverable copying, not a transaction. It needs temporary disk
space for both trees, has no crash/power-loss guarantee, and does not lock out
concurrent editors or Git tools. Do not modify either repository or run parallel
preparation commands while it runs. Content hashes do not verify permissions,
ownership or timestamps. Hostinger deployment consistency is separately
non-atomic, an accepted limitation.

## Production procedure

1. Complete implementation and automated verification.
2. Review source changes.
3. Commit and push application source changes.
4. Confirm the source working tree is clean.
5. Run `npm run build`.
6. Test that artifact with `npm run preview` where applicable.
7. Optionally run `npm run deploy -- --dry-run`.
8. Run `npm run deploy`.
9. Review `solace-garden-www` changes in GitHub Desktop.
10. Manually commit and push the deployment repository.
11. Deploy through Hostinger Git integration; use the hPanel Deploy button if automatic execution fails.
12. Verify the deployed application.

**Build once, test that artifact, deploy that artifact.**

The private destination repository is connected to the public Hostinger site. D2/D3 accepted December 1, 2026. Automatic deployment attempts were triggered but failed; manual hPanel Deploy succeeded and is the accepted workflow pending separate hosting troubleshooting. Verify live build-info.json after every deployment. Do not assume a Git push alone published the artifact.

Rollback: in the deployment repository revert the latest artifact commit, push, deploy via hPanel if necessary, and verify live metadata. Restore by reverting that revert. Keep the installed PWA running until freshness diagnostics have been checked; accept updates explicitly. This procedure was verified with builds 2 and 3, including IndexedDB preservation. See [milestone history](MILESTONE_HISTORY.md#garden-v1-8g--build-id-and-pwa-freshness).

## Utility verification

`npx vitest run scripts/deploy.test.js` uses only disposable temporary sibling
repositories. It covers eligibility, empty clones, repository identity and
cleanliness, ignored files, symlinks/special files, synchronization, hashes,
copy/integrity failures, rollback, retained recovery copies and CLI behavior.
The real deployment repository must not be used for implementation testing.
Full Vitest, production build and `git diff --check` supplement focused checks.
Playwright and actual deployment acceptance belong to the developer.
