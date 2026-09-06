# Rolldown panic: `oxc_index` index out of bounds on HMR re-bundle (vite `experimental.bundledDev`)

With a Vite dev server running with `experimental.bundledDev: true` and a **connected HMR client
(real browser)**, editing the entry module so that a cross-module import becomes used / unused
(e.g. commenting / uncommenting the call of an imported function) makes Rolldown panic during the
page-reload re-bundle:

```
11:20:22 PM [vite] (client) hmr update src/main.ts
11:20:22 PM [vite] (client) bundling for page reload no hmr boundary found for module `index.html`
Rolldown panicked. This is a bug in Rolldown, not your code.

thread 'rolldown-worker' panicked at oxc_index-5.0.0/src/indexing.rs:38:10:
index out of bounds: the len is 1 but the index is 1
```

The `len` value matches the size of the re-bundled module graph (it grew from `1` to `11` as more
modules were added to the app), which suggests an off-by-one index into a per-bundle index vector.

Plain TypeScript only — **no framework and no Vite plugins are involved**.

## Environment

- vite `8.2.2` (rolldown `1.2.7`) — latest at time of writing; originally observed on vite `8.2.1` (rolldown `1.2.1`) in a Vue app
- macOS (arm64), Node.js `v24.20.0`

## Reproduction

```bash
pnpm install
pnpm dev          # serves on http://localhost:5173 (add --port 3210 to match the log below)
```

1. Open the page in a real browser and wait for `[vite] connected` (the HMR websocket must be up).
2. Edit `src/main.ts`: comment out the `void helper()` line, save.
3. The terminal prints `bundling for page reload ...` followed by the Rolldown panic.
4. Uncomment the line and save — the panic fires again.

Observed outcomes of the panic:

- sometimes it only kills the rolldown worker thread; the dev server keeps serving and subsequent
  rebuilds succeed (this is what `panic.log` shows), and
- sometimes the panic propagates through `triggerUncaughtException` and kills the whole dev
  server process (exit code 1) — the fatal variant seen in a larger real-world project.

Full panic output of one run is in [`panic.log`](./panic.log).

## Key observations

- **A connected HMR client is required.** Performing the exact same edit while only fetching
  `index.html` / the bundle over HTTP (curl, no browser) never panics — the edit then goes
  through a different (lazy) rebuild path.
- **`import.meta.glob` in the edited entry is required.** The exact same app with the glob
  replaced by static imports (`import { boot } from './page'`) runs the identical
  `hmr update` → `bundling for page reload` → `page reload` pipeline without panicking.
- **The edit must change the module graph.** Toggling the usage of an *imported* binding
  (`void helper()` — the `./helper` module drops out of / re-enters the bundle) panics reliably,
  while:
  - toggling a plain value (`const trigger = 1` → `2`), or
  - toggling the usage of a function *defined in the same file*
  do not panic, even though they run the same rebuild pipeline.
- Vue, `@vitejs/plugin-vue`, `.vue` SFCs, `@vueuse/core` and CSS pre-processing are **not**
  needed; this pure-TS app still panics. (Originally observed in a Vue app with
  `unplugin-vue-components` and several plugins enabled.)

## Files

```
index.html
vite.config.ts        # only: experimental.bundledDev (no plugins)
src/main.ts           # imports helper, import.meta.glob('./page.ts') — edit this
src/helper.ts         # exported empty function; its usage is toggled
src/page.ts           # module loaded through import.meta.glob
panic.log             # captured panic output (RUST_BACKTRACE=full)
```
