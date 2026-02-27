# fsevents 2.3.3 silently fails to deliver events on macOS 26+

The pre-built `fsevents.node` binary in fsevents 2.3.3 loads successfully and exposes the expected API, but `fsevents.watch()` silently fails to deliver file change events on macOS 26 (Tahoe). Meanwhile, `fs.watch()` (kqueue-based) works correctly.

This causes Vite, Storybook, and any other tool using chokidar with `useFsEvents: true` (the default on macOS) to miss all file changes — breaking HMR and live reload.

## Reproduction

```bash
pnpm install
node check-fsevents.mjs
```

## Expected

Both `fs.watch` and `fsevents.watch` detect file changes.

## Actual

```
fsevents loaded: yes
fsevents.watch: function
fsevents watcher started: yes

File written, waiting for events...

Results:
  fs.watch (kqueue) detected change: true
  fsevents detected change:          false

BUG CONFIRMED: fsevents.watch() silently fails to deliver events.
```

The native addon loads, the watcher starts without error, but events are never delivered.

## Root Cause

The pre-built `fsevents.node` binary (universal arm64/x86_64) was compiled against an older macOS SDK:

```
# Pre-built fsevents.node
CoreFoundation  1953.255.0
CoreServices    1228.0.0

# System (macOS 26.2)
CoreFoundation  2420.0.0
```

The FSEvents API calls in the pre-built binary appear to succeed but never schedule or deliver events on the newer macOS version.

## Impact

Any tool using chokidar 3.x on macOS defaults to `useFsEvents: true`. When this bug manifests:
- **Vite**: HMR never fires, stale modules served even after page reload
- **Storybook**: Stories never update, requires full restart
- **webpack-dev-server**: Same — no hot reloading

## Workaround

Force chokidar to use `fs.watch` (kqueue) instead of fsevents:

```js
// vite.config.ts
export default defineConfig({
  server: {
    watch: { useFsEvents: false }
  }
})
```

Or in Storybook's `.storybook/main.ts`:

```ts
export default {
  viteFinal(config) {
    config.server ??= {}
    config.server.watch ??= {}
    config.server.watch.useFsEvents = false
    return config
  }
}
```

## Versions

- fsevents: 2.3.3 (latest, pre-built binary)
- Node: v24.13.0 (Nix-managed)
- macOS: 26.2 (Darwin 25.2.0, Tahoe)
- chokidar: 3.6.0 (bundled in Vite)
- Vite: 7.3.0

## Related

- https://github.com/fsevents/fsevents/issues/406 (upstream)
- https://github.com/overengineeringstudio/effect-utils/issues/280
