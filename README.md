# DSH Plugin Template

English · [简体中文](README.zh.md)

For people building a DSH right-sidebar plugin: one command generates a minimal project that a real host will load, that builds, and that passes the package-contract check. Ships with the versioned library `dsh-plugin-kit`.

[![version](https://img.shields.io/badge/template-0.3.0-1f6feb?style=flat-square)](package.json)
[![kit](https://img.shields.io/badge/plugin--kit-0.5.0-8957e5?style=flat-square)](packages/plugin-kit/package.json)
[![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.2--rc.2%20%3C0.3.0-2ea043?style=flat-square)](package.json)
[![node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square)](package.json)
[![presets](https://img.shields.io/badge/presets-5-d97706?style=flat-square)](#presets)
[![license](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

## Why this exists

A DSH plugin has to satisfy five things at once: the Host entry, the Client factory, `cordis.patch.yml`, the package manifest, and the artifact format. Get any one wrong and the host still loads something — the tab just never appears, or it appears blank, with no error that names the cause. This repository pins those five down: the generator writes identity and manifest, the builder enforces the artifact format, and the contract check rejects non-conforming fields before you pack.

It does not try to solve your business problem. What the page shows, which endpoints it calls, and whether it registers tools are yours to write in the generated project.

## Three entry points

| Entry | Who uses it | Where to start |
| --- | --- | --- |
| Generator | Starting a plugin from zero | `npm run create-plugin` (`scripts/create-plugin.mjs`), five presets below |
| Library | You already have a plugin project and want build, UI, HTTP, and test fixtures | `packages/plugin-kit`, `dsh-plugin-kit@0.5.0`, six subpath exports |
| Package contract | You want to know whether the host will reject your package | `npm run check` / `npm pack`, via `checkPackageManifest` and `checkPlugin` |

`dsh-plugin-kit` has no root entry, only subpaths: `/client` (page registration and conversation resolution), `/ui` (bundled components), `/host` (host routes, workset seam, plugin version), `/http` (page request scopes), `/build` (build and contract checks), `/testing` (sidebar fixture). That split keeps browser code from pulling in Node or UI by accident.

## Install

Prerequisites: Node `^24.22.3 || >=26.13.1` and npm; a DSH host in the `engines.dsh` range `>=0.2.2-rc.2 <0.3.0`; a working `dsh` command to install the plugin into a host; an installed DSH Desktop only for `npm run test:host`. On a host below 0.2.2-rc.2 there is no `uiSession`, so the tab body cannot resolve its conversation and the page stays blank. On an older Node, npm warns rather than blocks by default, but the toolchain has not been validated there (not verified); CI pins Node 24 (`.github/workflows/ci.yml:22`).

```sh
git clone https://github.com/zhuoxiaoshuai/dsh-plugin-template.git
cd dsh-plugin-template
npm install
```

**Result:** `node_modules/dsh-plugin-kit` resolves to `packages/plugin-kit` through a `file:` dependency; nothing is fetched from the registry.

There is no external service to set up: generation, build, contract checks, and tgz packing all run locally.

## Quick start

Six steps from zero to a tab of your own in the right sidebar; every command is copy-pasteable.

1. Generate a plugin project. `--dir` must be missing or empty; the generator refuses to overwrite.

   ```sh
   npm run create-plugin -- --dir ./artifacts/my-plugin --name dsh-my-plugin --id my-plugin --label 我的插件 --preset sidebar
   ```

   **Result:** `artifacts/my-plugin/` contains `src/index.ts`, `src/identity.ts`, `src/client/index.ts`, `src/client/page.ts`, `cordis.patch.yml`, `package.json`, `vendor/dsh-plugin-kit-0.5.0.tgz`, and `test/client.test.mjs`.

2. Install inside the generated project. It consumes the kit tarball from `vendor/`, not this repository's path.

   ```sh
   cd artifacts/my-plugin
   npm install
   ```

   **Result:** install completes and `node_modules/dsh-plugin-kit` comes from `vendor/dsh-plugin-kit-0.5.0.tgz`.

3. Change the identity. At minimum edit `name` in `package.json`, `name` and `id` in `cordis.patch.yml`, and `PLUGIN_ID` / `TAB_ID` / `TAB_KIND` / `TAB_LABEL` in `src/identity.ts`. All four spots must agree (see [Identity contract](#identity-contract)).

   **Result:** four places carry one name — `package.json` `name` equals `cordis.patch.yml` `name`, `cordis.patch.yml` `id` equals `package.json` `pluginKit.pluginId`, and `PLUGIN_ID` (the source of both `export const name`) equals the same value; generated projects write `TAB_KIND = TAB_ID` (`scripts/create-plugin.mjs:50`), so only `TAB_ID` needs editing there, while this repository's own template keeps two separate literals. Step 4 is what proves it, not your eyes: a package/patch mismatch exits with `Package/patch identity mismatch` (`packages/plugin-kit/src/build/check.ts:114-126`), and the sidebar fixture requires exactly one runtime page per declared `tabId` (`:180-183`).

4. Run the checks.

   ```sh
   npm run check
   ```

   **Result:** type check passes, tests print `pass` with no `fail`, and the build stage prints `DSH spec conformance OK (template)`. A non-zero exit means the contract has errors — do not pack past this step.

5. Pack.

   ```sh
   npm pack
   ```

   **Result:** `dsh-my-plugin-0.1.0.tgz` appears in the current directory; `tar -tzf` lists `lib/index.js`, `lib/client.js`, `lib/types/**/*.d.ts`, and both `.map` files.

6. Install into the DSH desktop profile.

   ```sh
   dsh plugin --profile desktop add ./dsh-my-plugin-0.1.0.tgz
   ```

   **Result:** the right sidebar shows the entry named by `TAB_LABEL` from step 3; opening it shows the blank page, with a `guide` card on the start page.

   `desktop` is the desktop app's profile. A web host is a different profile: there, replace it with `web` (`dsh plugin --profile web add …`), because a package installed into one never shows up in the other. The command shape comes from `scripts/host-acceptance.mjs:56`, which writes `web` on purpose — that script boots `dsh web` against an isolated `profiles/web` (`:20`, `:63`), so the two values are not interchangeable. `NOT_RUN` this round: the sandbox has no `dsh` command and no DSH Desktop, so neither value was executed here.

Start writing business code in `src/client/page.ts` (or `.tsx`). `typescript`, `react`, and friends install into the generated project's own `node_modules`, not this repository.

Uninstall:

```sh
dsh plugin --profile desktop remove dsh-my-plugin
```

**Result:** `dsh.profile.bundles` in the profile's `package.json` no longer lists the package — that is exactly what `scripts/host-acceptance.mjs:131-132` asserts.

This package is not published to npm yet (`docs/compat/compatibility.md:50`); the tgz is the only route today. If it is published later, `dsh plugin add <pkg>@<version>` pins a version and skips registry replication lag — not verified.

## Presets

The five presets are defined in `scripts/create-plugin.mjs:8`; `--preset` accepts nothing else.

| preset | Use it for | Client | Host tools/skills | Business test |
| --- | --- | --- | --- | --- |
| `sidebar` | One blank page plus tab and input entry; you write the rest | yes | no | yes, `test/client.test.mjs` |
| `workbench` | A resource workbench: forms, select, table, tree, split pane, feedback | yes | no | no |
| `host-tools` | A single read-only tool `<id>_status` that returns the plugin version; no UI | no | tools | no |
| `skill` | A skill resource pack only (`skills/<id>/SKILL.md` ships in the tgz) | no | skills | no |
| `full` | Sidebar page and host tools in one package, `pluginKit.kind` is `custom` | yes | tools | yes |

`workbench` copies its page from `examples/workbench/page.tsx` and uses the kit's own components, so it does not depend on host component packages. The `test/client.test.mjs` written by `sidebar` and `full` contains real assertions (page registration, input entry, no leak on dispose), not placeholders. `workbench`, `host-tools`, and `skill` generate no business test, so a green `check` says nothing about business behaviour.

Multi-page: `--pages plan,record` applies only to client presets. Each page gets its own `src/client/pages/<id>`; the first page keeps the input entry, the rest get `entry: false`, and `pluginKit.kind` becomes `custom`. To fill the sidebar on open, pass `presentation: 'fullscreen'` to `registerSidebarPage`.

## Generated project layout

```
my-plugin/
├── src/
│   ├── index.ts              # Host entry, export name / apply
│   ├── identity.ts           # PLUGIN_ID / TAB_ID / TAB_KIND / TAB_LABEL
│   ├── client/
│   │   ├── index.ts          # Client entry, registers tab and input entry
│   │   └── page.ts           # business page (page.tsx for workbench)
│   └── client/pages/         # one directory per page when multi-page
├── test/client.test.mjs      # sidebar fixture assertions (sidebar / full only)
├── skills/<id>/SKILL.md      # skill preset only
├── vendor/                   # kit tgz, kept with source, never in the runtime tgz
├── scripts/build.mjs         # calls buildPlugin from dsh-plugin-kit/build
├── cordis.patch.yml          # plugin load patch
├── package.json              # pluginKit / dsh / exports / files
├── tsconfig.json
├── tsconfig.build.json
└── .npmrc                    # legacy-peer-deps=true
```

This repository itself:

```
.
├── src/                    # the template's own Host/Client entries and blank page
├── packages/plugin-kit/    # library: build, contract checks, UI, HTTP, test fixture
├── templates/              # generator source fragments (sidebar / host-tools / skill / shared)
├── examples/               # workbench, communication, iframe, tool-card, and other samples
├── scripts/                # build, generator, four kinds of acceptance scripts
├── test/                   # 41 test() call sites
├── docs/                   # guide / release / compat / history
├── artifacts/              # acceptance output, generated locally, not committed
└── dist/                   # kit archives, generated locally, not committed
```

## Identity contract

Four names must agree, otherwise the host mounts the plugin but no tab is registered:

| Field | Location | Rule |
| --- | --- | --- |
| `name` | `package.json` | identical to `name` in `cordis.patch.yml` |
| `id` | `cordis.patch.yml` | equals `PLUGIN_ID` in `src/identity.ts` |
| `PLUGIN_ID` | `src/identity.ts` | both Host and Client `export const name` derive from it |
| `TAB_ID` / `TAB_KIND` | `src/identity.ts` | equal to each other; the tab type id, the `openTab` kind, and the keyed seat `key` all use this string |

`pluginKit.pluginId` must match `^[a-z][a-z0-9-]*$`. `TAB_LABEL` is the display name shared by the start-page card, the tab title, and the input-box chip; non-ASCII labels (the sample uses Chinese) are fine. The root template's `src/identity.ts` also carries `TAB_GUIDE_ORDER` (default 99, while host builtins use 10 and 20), but generated projects do not.

`dsh.client.inject` describes package-level dependencies, not Cordis service injection. It may only list packages whose source declares `dsh.client` (whitelist in `packages/plugin-kit/src/build/client-packages.ts`, 114 client packages as of the 0.2.3-alpha.4 baseline). Service injection goes in `export const inject` in `src/client/index.ts` and must include `sessions` and `uiSession`.

## Build and artifacts

`npm run build` runs three stages (`scripts.build` in `package.json`):

1. `build:kit`: `tsc -p packages/plugin-kit/tsconfig.json`, then copy the authoritative docs into the kit package (`scripts/sync-kit-docs.mjs`).
2. `node scripts/build.mjs`: calls `buildPlugin()`, which compiles and validates in a temporary directory and only then replaces `lib`; on failure the previous artifacts survive, so you never get half an output.
3. `tsc -p tsconfig.build.json`: emits `lib/types/**/*.d.ts` plus declaration maps.

Artifact rules:

- Host output is Node ESM (`lib/index.js`) with sourcemaps.
- Client output is a `window.__ModuleLoader__.load(...)` CJS factory (`lib/client.js`) with no top-level `import`/`export`.
- `main`, `types`, and `exports["."]` mirror each other; `exports["./client"]` points at `lib/types/client/index.d.ts` plus `lib/client.js`.
- React and ReactDOM stay external as peer dependencies; everything else is bundled per the package manifest.
- `lib/` belongs to the builder. Do not edit it. Only resources declared in `pluginKit.resources` survive; a Worker needs a matching entry.

Resource metadata is small and fixed: `locale/en.json` and `locale/zh.json` supply the card title and the one-line description, and the root `icon.svg` (128×128 vector, geometric, no text) is declared as `icon` in `package.json`. Both are listed in `files`, so a packed tgz carries them. That is the whole display surface — there is no screenshot, logo set, or raster `icon-180.png` in the repository.

## Tests and package contract

`npm run check` = `build:kit` + `typecheck` + `test` + build-and-artifact check. Tests live in `test/*.test.mjs` and run serially (`--test-concurrency=1`) to avoid the intermittent Node 24 test-runner IPC deserialization failure across parallel child processes. There are 41 `test()` call sites (static count, not executed this round).

`checkPlugin` (`packages/plugin-kit/src/build.ts:73`) delegates the manifest rules to `checkPackageManifest` (`packages/plugin-kit/src/build/check.ts:68`) and picks a level from `pluginKit.checks` (`check.ts:69-73`); generated projects use the strict `template` level, where all 10 rules are errors, and each rule is one branch: `dsh.manifestVersion === 1` (`check.ts:83`); `engines.dsh` admitting the target host line (`:87`, matcher at `:43-48`); a valid `pluginKit.pluginId` (`:90`); `exports["."]` with both `types` and `default` (`:92-93`); `main`/`types` mirroring that export (`:96`); `files` covering the host artifact (`:98`) and `lib/client.js` with `lib/client.js.map` (`:104`); `dsh.client.platform === "web"` (`:101`) with a consistent `exports["./client"]` (`:103`); `dsh.client.inject` inside the whitelist (`:24`) and `dsh.client.external` naming packages only (`:29-31`), both through `checkClientInject` (`:111`); and client injection including `sessions` and `uiSession` (`:153`). Success prints `DSH spec conformance OK (<level>)` (`build.ts:77`); any error exits non-zero.

The acceptance layers do not substitute for each other:

| Command | What it covers | Prerequisite |
| --- | --- | --- |
| `npm run test:package` | Full `check`, then seven consumers each install from the vendor tgz, build, and pack (the seven scenarios are listed in `scripts/package-acceptance.mjs:11`) | none |
| `npm run test:ui` | Browser behaviour and screenshots for kit components (core + composition) | a Playwright browser; defaults to installed Edge, override with `PLAYWRIGHT_CHANNEL` |
| `npm run test:ui:baselines` | Three public component source baselines | source directories such as `DPK_BASELINE`; missing ones record NOT_RUN |
| `npm run test:host` | Installs a concrete tgz into a disposable `DSH_HOME` and drives the web profile | an installed DSH Desktop; `DSH_DESKTOP_APP` pointing at it |

Reports land in `artifacts/<kind>/run-*/report.json`; `latest.json` reflects the most recent run and is updated even on failure — an old PASS is not this run's result.

## Permissions and boundaries

This package (the root template) **registers no tools**: `apply` in `templates/shared/host.ts` is empty. It never calls `settings.register` and never touches the host's tool directory or another plugin's files. Among the presets, only `host-tools` and `full` register a tool (one read-only `<id>_status`) and only `skill` ships a skill (`SKILL.md`); everything else is yours to write in the generated project.

| Action | Human | AI | Where it lands | What bounds it |
| --- | --- | --- | --- | --- |
| Read the repository (source, docs, tests) | allowed | allowed | nothing is written | — |
| Edit template or kit source | allowed | allowed | `src/`, `packages/plugin-kit/src/` | `npm run check` must print `DSH spec conformance OK (template)` |
| Run npm scripts (`check` / `build` / `test` / `preview`) | allowed | allowed | `lib/`, `artifacts/`, `dist/` — all three in `.gitignore` | none of them touch a DSH profile |
| Generate a project | allowed | allowed | only the directory passed as `--dir` | the generator refuses a non-empty directory (`scripts/create-plugin.mjs:19`) |
| Install or uninstall the plugin in a real profile | `dsh plugin --profile <profile> add\|remove` | prints the command, does not run it | the profile's `package.json` and `node_modules` | the only script that runs the CLI is `test:host`, whose `DSH_HOME` is a run directory under `artifacts/` (`scripts/host-acceptance.mjs:20-21`) |
| Publish to npm | allowed, has not happened | not allowed | registry | not published (`docs/compat/compatibility.md:50`) |
| Write host config, the tool directory, or an existing plugin | owned by the respective plugin | not allowed | — | no code path exists in the template or in the kit |
| Register settings entries | — | not allowed | — | `settings.register` is never called |
| Business requests, credentials, user data | decided by the generated project | decided by the generated project | the project's own storage | the template writes no token, cookie, or record of its own |
| Audit trail | — | — | — | the template produces none; `artifacts/**/report.json` are local run records for humans, not an audit log |

The "not allowed" cells describe the code, not a sandbox: a model with shell access has the same rights on this machine as you do. What the template actually guarantees is narrower and checkable — it contains no code path that writes host config, registers settings, or runs `dsh` for you, so neither a person nor a model following this document needs those rights to finish the six steps.

**Credentials and data.** The repository stores nothing of yours: no token file, no cookie jar, no database, no telemetry. The only run data is under `artifacts/<kind>/run-*/`, written by the acceptance scripts and ignored by git. The kit's `/http` carries the browser's same-origin credentials and never retries a write by itself; it does not persist them. What a generated project stores is your decision, outside the scope of this repository.

**When the outcome is unclear.** `npm run check` proves types, contract, and artifact format only, not business behaviour; `test:ui` passing is not real-host acceptance; a timed-out, disconnected, or cancelled write is never read as success or failure. If the tab does not appear after install, do not reinstall first — check the profile and `dsh.profile.bundles` as described in the next section. If you cannot tell whether a change reached the host, repack and reinstall instead of editing files inside the profile.

## Legacy iframe example (0.2.x)

`examples/iframe/page.tsx`, `examples/communication/frame-bridge.ts`, and `test/frame-bridge.test.mjs` are the 0.2.x-era embedded-window approach: `postMessage` between the page and an iframe, with `createFrameBridge` validating origin, `event.source`, message shape, `requestId`, and generation, plus frame replacement, cancellation, and timeout.

Do not use it for page-to-host communication in new plugins. Since the 0.3 baseline, page requests go through `requestJson` / `createPageRequestScope` from `dsh-plugin-kit/http`, and the host side uses `registerJsonRoute` (order: host auth → method → business authorize → size → JSON → input validation). The frame bridge only makes sense when you genuinely embed a third-party page.

The sample and its test are kept as-is this round and are an open item: it is the only coverage in the repository for frame replacement, late replies, and cancellation, so deleting it would drop that regression coverage. The generator never emits the iframe sample, so new projects do not land on this path.

## Troubleshooting

| Symptom | Do this |
| --- | --- |
| `npm install` reports `EBADENGINE` or engine warnings | `node -v` should be 24.x; switch with nvm / fnm and reinstall. CI pins Node 24 (`.github/workflows/ci.yml`) |
| `create-plugin` refuses the directory | `--dir` must be missing or empty; pick another path or clear it yourself |
| Generated project cannot resolve `dsh-plugin-kit` | check `vendor/dsh-plugin-kit-0.5.0.tgz` exists and `.npmrc` contains `legacy-peer-deps=true` |
| `npm run check` never prints `DSH spec conformance OK` | the contract has errors or an earlier stage failed: read the error list and compare with the 10 rules above |
| `dsh.client.inject` lists a package outside the whitelist | only the 114 client packages in `client-packages.ts` are allowed; service injection belongs in `export const inject` in `src` |
| `engines.dsh` / `exports.types` / `files` reported as invalid | walk the four rules in "Build and artifacts"; `files` must include `lib`, plus `lib/client.js` and its `.map` when a Client exists |
| `test:ui` cannot start a browser | it launches system Edge (`channel: 'msedge'`); without Edge, set `PLAYWRIGHT_CHANNEL` to an installed channel |
| `test:host` cannot find the DSH install | set `DSH_DESKTOP_APP` to your install location; the script prefers it instead of guessing defaults |
| No new tab in the right sidebar after install | see the first item under Emergency paths |
| `npm run pack:kit` refuses to overwrite, reporting the same version with different content | a stale archive for that version is already under `dist/kit/<version>/`: delete the directory and rerun, or bump the version before archiving |

## Emergency paths

**Tab never appears after install.** First confirm you installed into the profile you actually launch (web and desktop are separate profiles), then check whether `dsh.profile.bundles` in that profile's `package.json` lists your package — that field is what the uninstall case asserts (`scripts/host-acceptance.mjs:131-132`). Missing means it never installed; reinstall. Present but invisible means restart DSH, and if it is still missing verify that `name` in `cordis.patch.yml` equals `name` in `package.json`.

**Tab appears but is blank or throws.** Re-run `npm run build` to regenerate `lib`, and confirm nobody hand-edited `lib/`. Then check the host version: below 0.2.2-rc.2 there is no `uiSession`, so the tab body cannot resolve its conversation and the host must be upgraded. A console error saying the client factory `id` differs from the package name means `PLUGIN_ID` and `package.json` `name` disagree.

**Build broke and you want the last working output.** `buildPlugin` keeps the previous `lib` on failure, so do not `rm -rf lib`; fix the source and re-run `npm run build`. To roll the repository itself back: `git checkout <tag or commit>`, delete `node_modules`, `npm install` again. There is no published npm version of this template, so you cannot install "the previous template" that way (not verified).

**Remove it completely.** `dsh plugin --profile desktop remove dsh-my-plugin` (use the same profile value you installed with — `web` for a web host), then confirm `dsh.profile.bundles` no longer lists the package; if it still does, delete `node_modules/<package>` from that profile and restart.

**Profile got messy.** `test:host` uses a disposable `DSH_HOME` under `artifacts/` (`scripts/host-acceptance.mjs:20-21`) and never touches your daily profile. Delete that run directory and run it again.

## Versions and compatibility

| Part | Version | Source |
| --- | --- | --- |
| Root template `dsh-plugin-template` | 0.3.0 | `package.json` |
| Library `dsh-plugin-kit` | 0.5.0 | `packages/plugin-kit/package.json` |
| Library inside this repository | `file:packages/plugin-kit`, one copy, built first by `build:kit` | `package.json` devDependencies |
| Library inside a generated project | `vendor/dsh-plugin-kit-0.5.0.tgz`; the filename must equal the kit version | `scripts/create-plugin.mjs:23` |
| DSH host | `engines.dsh: >=0.2.2-rc.2 <0.3.0` | `package.json` |
| Source baseline | DSH `0.2.3-alpha.4` | `docs/compat/compatibility.md:3` |
| Host verified on a real install | CLI self-reported `0.2.2-rc.5` | `docs/compat/compatibility.md:40` |
| React / ReactDOM | 19.3.1 (peer, external) | `package.json` |
| TypeScript | ^6.0.3 (devDependency) | `package.json` |
| Node | `^24.22.3 || >=26.13.1` | `package.json` |

`engines.dsh` accepts the 0.2.x line only. There is exactly one kit version per repository: this one is 0.5.0, a generated project pins it in `vendor/`, and upgrading means packing a new kit tgz, replacing that file, bumping the `file:` dev dependency, and reinstalling. It never rewrites your business source.

**Known differences.** Four sibling repositories vendor this library as a build dependency, on three kit versions: `dsh-workset` ships `vendor/dsh-plugin-kit-0.5.0.tgz`, `dsh-api-workbench` and `dsh-code-search` still pin `vendor/dsh-plugin-kit-0.4.0.tgz`, and `dsh-remote-exec` stays on `vendor/dsh-plugin-kit-0.3.2.tgz`; each carries that `file:` entry in its own `package.json`. This repository does not promise to bring them to 0.5.0; read the `vendor/` file of the repository you are building when a build behaves differently.

## Validation status

| Layer | This round (2026-12-20) | Previous record (2026-12-08) |
| --- | --- | --- |
| Types, contract tests, build, factory | NOT_RUN: sandbox has no `node_modules` | PASS: 41/41, `DSH spec conformance OK` |
| Seven-scenario tgz isolation | NOT_RUN: same reason | PASS: 7/7 |
| Browser behaviour (`test:ui`) | NOT_RUN: same reason, no browser either | PASS: core and composition |
| Real web host (blank page) | NOT_RUN: no `dsh` CLI, no DSH Desktop | PASS: installed CLI reported 0.2.2-rc.5 |
| Real web host (workbench) | NOT_RUN | historical PASS, not re-run |
| Native desktop window | NOT_RUN | NOT_RUN: the script drives the web profile only |
| filesystem skill real load | NOT_RUN | NOT_RUN: packaging and resource declaration only |

No screenshot ships with this repository. The round that wrote this page had no DSH Desktop and no browser, so there was nothing real to capture and none is presented as if there were; the only image asset in the tree is the root `icon.svg`. `npm run test:ui` writes its screenshots to `artifacts/ui/` on your machine, and that directory is git-ignored — the documents name the command, never a path inside the repository.

Details and evidence index: [compatibility record](docs/compat/compatibility.md).

## Development commands

All of these come from `scripts` in `package.json`.

| Command | Purpose | Prerequisite | This round |
| --- | --- | --- | --- |
| `npm run check` | `build:kit` + type check + 41 tests + build and artifact check | `npm install` done | NOT_RUN |
| `npm run build` | `build:kit` + `buildPlugin` + emit `lib/types` | same | NOT_RUN |
| `npm run typecheck` | `tsc --noEmit` | same | NOT_RUN |
| `npm test` | `node --test --test-concurrency=1 test/*.test.mjs` | same | NOT_RUN |
| `npm run create-plugin -- --dir … --name … --id … --label … --preset …` | generate a project | same | NOT_RUN |
| `npm run pack:kit` | archive the kit: `dist/kit/0.5.0/*.tgz` + manifest + SHA256SUMS | same | NOT_RUN |
| `npm run preview` | standalone component showcase, prints a URL; append `?demo=resource\|request\|card\|lifecycle\|iframe\|v2` | same | NOT_RUN |
| `npm run test:ui` | browser behaviour and screenshots | a Playwright browser | NOT_RUN |
| `npm run test:ui:baselines` | three component source baselines | the matching source directories | NOT_RUN |
| `npm run test:package` | seven-consumer tgz isolation install, build, pack | same | NOT_RUN |
| `npm run test:host` | real-host acceptance in a disposable profile | DSH Desktop + `DSH_DESKTOP_APP` | NOT_RUN |
| `npm pack --pack-destination dist` | pack this template (prepack builds first) | same | NOT_RUN |

Nothing ran this round: the sandbox has no `node_modules`, no `dsh` command, and no browser. NOT_RUN is not a pass.

## Docs

- [Documentation index](docs/README.md)
- [Scripts and delivery workflow](docs/guide/workflow.md)
- [Library API (since 0.2)](docs/guide/api-v2.md)
- [UI components and minimal examples](docs/guide/ui.md)
- [Upgrade notes for 0.3](docs/release/upgrade-0.3.md)
- [Compatibility and acceptance record](docs/compat/compatibility.md)
- [Library README](packages/plugin-kit/README.md)

Examples: [optional host route](examples/communication/host.ts) / [page request](examples/communication/client.ts), [full workbench](examples/workbench/page.tsx), [toolview card](examples/tool-card/page.tsx), [legacy iframe sample](examples/iframe/page.tsx).

## Contributing and license

Out of scope: editable grids, code editors, terminals, drag-and-drop trees, complex layouts, business execution engines. Versioning, EXE/ZIP, release, and install stay in plugin-installer.

Run `npm run check` before sending a change. When editing docs, update both languages and keep the section order identical.

[MIT](LICENSE) © 2026 zhuoxiaoshuai
