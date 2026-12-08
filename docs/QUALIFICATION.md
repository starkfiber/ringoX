# V3 qualification · 2026-12-08

Status: **local beta**, not blanket production certification. Evidence from private app renewals stays on the owner’s Mac; the public source contains synthetic regression fixtures only.

| Check | Actual result | Limit |
| --- | --- | --- |
| Regression suite | 20 passed, 0 failed | Includes real child processes, cancellation, replay recovery, fresh MCP and HTTP boundary checks. |
| Fresh stdio MCP | Initialized, listed 23 unique tools, ran a V3 benchmark and rejected invalid arguments | Does not establish every client’s plugin reload behavior. |
| Original native macOS fixture | Swift compile and strict ad-hoc signature passed; 4.858 s end-to-end | One local run, no cross-tool compile comparison; native navigation and error/retry preview observed; broader app acceptance separate. |
| Cache routing | 68,904 KiB allocated in the CachePlus job; retained artifact 2,978,534 bytes | End-of-job allocation, not a peak measurement. Cache shares the physical SSD. |
| Source stability | Before/after source fingerprints matched | Boundary checks, not atomic snapshots. |
| Real read-only USB snapshot | 13,721 entries; 11,417 files; 9,067 bounded small-file hashes; digest matched prior inventory | Metadata and bounded small hashes, not full large-file rehash. No app data published. |
| Existing signed app renewal plan | Signature and exact identity passed; current profile accepted | Not a provisioning or account bypass. |
| Receipt audit | Actual build journal verified | Not a signed attestation; trusted head required to detect truncation. |
| Workbench | Live free space, mounted cache, recorded 67.3 MiB allocation and 4.86 s build rendered in browser | Read only. Does not intercept other applications’ storage. |
| iPhone renewals | Two user apps built and installed; selected app data compared; unrelated protected app retained | This private workflow used the preceding accepted Apple Blueprint engine; not a new RingoX install acceptance claim. One restored app’s network streaming remains unaccepted. |

## WhatIF boundaries exercised

Changed restore files, path traversal, symlink substitution, protected app removal/identity drift, capability changes, concurrent lease acquisition, unknown completion, modified/reordered/truncated journals, secret export paths, oversized benchmark requests, process failure/cancellation and interrupted completed-build recovery.

Two initial interface fixtures were corrected: a successful MCP response explicitly sets `isError:false`, and Node fetch did not send the requested spoofed Host header. The final Host refusal check uses a real HTTP request. These were test assumptions, not suppressed product failures.

## Measured routing latency

20 samples, one warm-up, Node 22.23.3, Darwin arm64. In-process route selection: p50 **0.031792 ms**, p95 **0.100542 ms**. Raw samples: `benchmark-routing.json`. This tiny routing workload says nothing about compilation speed, whole-program performance or disk capacity.

## Open release gates

- Fresh-machine prerequisite/setup validation and independent client installation.
- Broader platforms and device/backend combinations beyond the tested Mac/iPhone setup.
- App-specific visual/network acceptance is independent of signing and data preservation.
- No notarized desktop binary or App Store distribution.
- No controlled like-for-like benchmark against xtool, fastlane or Tuist.

Run `node --test tests/*.test.mjs` on Node 22+. Native build/device checks require an explicitly selected local project and supported prerequisites; tests never enroll an account or uninstall an app automatically.

## Customer workflow update — 3.0.0-beta.2 (2026-12-08)

- **24 automated tests passed**, including four customer-workflow tests: shared JavaScript/MCP schemas, CLI route/hash/sample validation, safe first-project creation and overwrite refusal, and bundled-guide/schema documentation integrity.
- CLI, stdio MCP and the local JavaScript client share the validated dispatcher. CLI now exposes route, inspect, hash and the complete tool schema list.
- Generated `docs/tools.json` and `docs/TOOLS.md` match the current 23-tool registry (`node scripts/reference.mjs --check`).
- Local landing page checked at desktop and 375 px width: no horizontal page overflow, walkthrough switching, arrow-key tab selection, MCP configuration copying and FAQ expansion passed.
- The native screenshot is the existing compiled SwiftUI starter. The build timing below is retained historical evidence, **not a new native build or an end-to-end productivity benchmark**.
- No new device operation, native compilation, account enrollment or signing change was performed for this documentation/interface update.

Fresh-machine setup, independent client acceptance and wider platform/device qualification remain open as listed above.
