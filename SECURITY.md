# Security

This document describes the security model of the Photo ID app.

## Renderer Isolation

The renderer process has no direct access to Node.js APIs. All system access is mediated through the preload scripts, which expose a limited API via `contextBridge.exposeInMainWorld()`. Project windows use `src/preload.ts` (full API surface). Edit windows use the narrower `src/preload-editor.ts`, which only exposes the IPC the editor actually needs (project/settings bootstrap, photo save/navigation, analysis) — anything that mutates project data, opens new windows, or interacts with the home/project screens is intentionally absent so a compromised editor renderer cannot reach those handlers.

- `nodeIntegration: false` - Node.js APIs are not available in the renderer
- `contextIsolation: true` - The preload script runs in an isolated context
- `sandbox: true` - OS-level sandboxing is enabled
- `webSecurity: true` - Same-origin policy is enforced
- `allowRunningInsecureContent: false` - Mixed content is blocked
- `setWindowOpenHandler(() => ({ action: "deny" }))` - Prevents arbitrary window creation
- `will-navigate` handler - Blocks navigation to arbitrary URLs from the renderer
- `setPermissionRequestHandler` - Denies all renderer permission requests (camera, geolocation, notifications, media, clipboard reads). The app does not use these capabilities. The single exception is `clipboard-sanitized-write`, required by the copy-to-clipboard buttons as it is write-only and cannot read existing clipboard contents

## Per-window sessions

Each project window owns its own Electron `Session`, allocated via `session.fromPartition()` when the window is created. CSP, the permission-request handler, and the `photo://` protocol are all registered on that per-window session, scoped to the window's project directory. Edit windows inherit their parent project window's session so editor `fetch()` calls resolve against the same handler.

In production these partitions are in-memory (no `persist:` prefix), so no renderer storage is written to disk and none is shared between the unrelated projects that may reuse a partition-name slot across launches. Development builds use `persist:` partitions because the DevTools extensions require them.

A renderer in window A cannot resolve `photo://` URLs that point inside window B's project, because A's session does not know about B's directory. This holds even if A's renderer is compromised and crafts URLs by hand.

## Content Security Policy

A Content Security Policy (CSP) is applied to all renderer responses via each window session's `webRequest.onHeadersReceived` handler. The policy restricts script sources to `'self'`, image sources to the app origin and the custom `photo://` protocol, and connections to the app origin and Sentry (when telemetry is enabled).

The `style-src` directive includes `'unsafe-inline'` because the Primer React component library applies runtime inline styles for layout and theming. This is a known trade-off as removing `'unsafe-inline'` would require a nonce-based approach that Primer does not currently support. The risk is mitigated by the strict `script-src 'self'` policy, which prevents injected inline styles from executing code.

## Custom Protocol (`photo://`)

All image rendering in the renderer uses the custom `photo://` protocol instead of `file://`. The protocol handler is registered on each project window's session and, for every request:

1. Resolves the requesting window's project directory via `windowManager.getDirectoryForWindow()` and returns 403 if no project is loaded
2. Validates that the requested file extension is in the allowlist (`PHOTO_FILE_EXTENSIONS`)
3. Validates that the resolved file path is inside that window's project directory (path traversal protection)
4. Returns 403 for any request that fails validation

The scheme is registered (globally, via `protocol.registerSchemesAsPrivileged`) with `corsEnabled: true` and responses set `Access-Control-Allow-Origin: *` so the edit window can `fetch()` full-size image bytes cross-origin (the renderer is loaded from the Vite dev server in development and `file://` in production - both are cross-origin to `photo://`). Cross-origin access to a custom protocol requires `corsEnabled` since [electron/electron#51152](https://github.com/electron/electron/pull/51152) as the path-traversal and extension checks above continue to gate which files are served.

## Path Traversal Protection

Backend file operations (duplicate, export, thumbnail generation, analysis) use `resolvePhotoPath()` to validate that constructed file paths do not escape the project directory. This guards against tampered project JSON containing traversal sequences (e.g. `../../`) in photo filenames.

## External Links

The renderer cannot open arbitrary URLs in the default browser. External link requests pass through `resolveExternalLinkUrl()`, which maps enum values to a hardcoded allowlist of URLs. Unrecognised values are silently ignored.

## Token Security

Analysis provider API tokens are encrypted at rest using Electron's asynchronous `safeStorage` API (`encryptStringAsync` / `decryptStringAsync`) and stored in a separate `tokens.json` file in the app user data directory. Tokens saved by earlier app versions with the synchronous `safeStorage` API (deprecated in Electron 45, removed in Electron 46) still decrypt with `decryptStringAsync` so users do not need to re-enter them. When `decryptStringAsync` reports `shouldReEncrypt` (the OS key was rotated or a stronger key is available), the token is re-encrypted with the current key and saved back so it keeps decrypting if the old key is later retired. This is best effort: if it fails, the request still uses the decrypted token, and the save is skipped if the stored token changed in the meantime (for example, the provider was deleted). Tokens are decrypted only at the moment of an API request and never sent to the renderer. Per-token encryption flags handle edge cases where encryption availability changes between sessions. On machines where secure storage is unavailable, tokens fall back to plaintext storage with a UI warning. Unpackaged development builds skip `safeStorage` and save tokens in plaintext to avoid a macOS Keychain prompt on every launch.

## macOS Entitlements

`entitlements.mac.plist` declares the OS-level capabilities the app is permitted to use under the macOS hardened runtime, which `@electron/osx-sign` enables by default. `forge.config.ts` applies it to the app and every helper and native binary through `osxSign.optionsForFile`, because `@electron/osx-sign` silently ignores top-level entitlement options and would otherwise fall back to its own broader defaults. The declared entitlements are kept to a minimum and only for what the app actively requires:

- `com.apple.security.cs.allow-jit` - Required for Electron's V8 JIT compiler to function under the hardened runtime

`allow-unsigned-executable-memory` and `disable-library-validation` are not needed: V8 only requires `allow-jit`, and `@electron/osx-sign` signs the `@napi-rs/canvas` native binaries with the app's own Developer ID, so library validation passes.

Keychain access for `safeStorage` relies on consistent code signing, as Electron recommends, rather than on an entitlement. macOS records a user's "Always Allow" keychain permission against the app's designated requirement (its bundle ID and Developer ID Team ID), so the permission persists across app updates as long as every release is signed with a Developer ID certificate from the same team and the `appBundleId` in `forge.config.ts` does not change. Changing either makes macOS treat the app as a different app and prompt for keychain access again.

Any future features that requires additional system access (camera, microphone, file access beyond user-selected, etc.) must add the corresponding entitlement to `entitlements.mac.plist` as part of that feature's implementation.

## Electron Fuses

Production builds use Electron Fuses to disable potentially dangerous features:

- `RunAsNode: false` - Prevents using the app binary as a Node.js runtime
- `EnableNodeOptionsEnvironmentVariable: false` - Blocks `NODE_OPTIONS`
- `EnableNodeCliInspectArguments: false` - Blocks debugging flags
- `EnableEmbeddedAsarIntegrityValidation` - Validates ASAR archive integrity (disabled on Windows where code signing modifies the binary after integrity checksums are embedded, which invalidates them)
- `OnlyLoadAppFromAsar: true` - Only loads code from the packaged archive
- `EnableCookieEncryption: true` - Encrypts cookies at rest

## Input Validation

All data crossing process boundaries is validated with Zod schemas (`src/schemas.ts`):

- Project files are validated on load via `parseProjectFile()`
- Settings and token files are validated on read with their respective schemas
- IPC payloads are validated in handlers before processing
- Analysis API responses are validated with schemas such as `analysisMatchResponseSchema`

## Reporting Security Issues

If you discover a security vulnerability, please report it by opening a private issue or contacting the maintainers directly rather than disclosing it publicly.
