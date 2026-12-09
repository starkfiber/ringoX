# V3 qualification · 2026-12-08

**3.0.0-rc.1** is the release candidate for the RingoX source package, CLI and MCP integration. The release includes the local signing preflight, SDK checks and recoverable release staging. Interruption recovery has been exercised against a local provider. Live TestFlight delivery and macOS notarization are pending. The public package contains synthetic test fixtures; private device and app evidence stays on the owner's Mac.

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

## Native Kit sprint — 3.0.0-beta.3 (2026-12-08)

**28 Node tests passed**: the existing interface/recovery/preservation checks plus source generation, all five bundled guide topics through the CLI, path/unknown-argument rejection, native kit catalog integrity and generated docs synchronization. The installed MCP server is separately smoke-tested at release.

The original Fieldnotes kit now includes six Swift files, a local Codable preferences store, create/edit, search, favorites, completion, confirmation before deletion and platform-specific navigation/settings. Both final generated targets compiled through CachePlus with source fingerprints unchanged.

| Target | Build operation | Cache allocated at completion | Execution scope |
| --- | --- | --- | --- |
| Mac | 4.635 s | 67.89 MiB | Ad-hoc signature verified; native controls exercised |
| iOS | 9.128 s | 72.38 MiB | Unsigned iOS artifact compiled; no new physical-device acceptance |

These are single final-run measurements with installed SDK/tooling, not cold setup time, sampled peak memory/disk, or comparative speed claims. Public sanitized measurements and source/artifact hashes: `native-kit-builds.json`. Earlier failed compiler attempts remain in local evidence; the initial scene conditional was corrected, then a narrow sidebar header/selected-icon contrast issue found by visual inspection was fixed and both final targets rebuilt.

**Native Mac interaction observed:** Command-N opens the editor; blank title disables Save; create/save; edit cancellation preserves state; saved title/completion/favorite survive quit and relaunch; search matches note content; unmatched search shows an empty state; Favorites only filters the library; delete opens a confirmation and cancellation retains the item; Settings opens through the native menu shortcut; Light appearance selected. No claim of exhaustive VoiceOver or iOS gesture testing in this sprint.

**Native store executable passed:** create, edit, persistence/reload, favorites/search, completion, blank-title refusal, deletion, Codable roundtrip and corrupt-data refusal without overwriting the original bytes. Tests use an isolated random preferences suite and clean up only that suite. Reusable Swift test source: `tests/native/StoreChecks.swift`.

**Web:** interactive favorite, empty/retry and theme previews; searchable eight-page `/docs/`; guide navigation and clipboard copying checked. These web components are labelled interpretations, not native-device screenshots. Linux and Windows/WSL documentation links to xtool's upstream development route; RingoX itself still qualifies build/device execution only on macOS.

## Rebuild and recovery regression

The CLI recovery regression starts a disposable controller process, kills it with SIGKILL after a synthetic retained artifact and worker record exist, then races two fresh CLI resume processes. It checks for one recovered receipt, unchanged artifact hashes, retained lock evidence, and no compiler marker. A subsequent retry leaves the receipt unchanged. This models interruption before receipt commit. The retained artifact and worker record are fixture data.

The Mac rebuild comparison uses a fresh disposable project, the same generated Swift files, debug settings, independent build directories, and five alternating-order edits to the same screen title. Each compiled executable must contain the new title. The measured scope is executable generation, with app packaging and signing measured separately by the native-kit qualification.

To reproduce with a mounted CachePlus backend and sufficient space, first generate a fresh Mac scaffold with name `Fieldnotes` and bundle ID `com.example.fieldnotes`. Then run:

```sh
python3 vendor/cacheplus/bank.py run ringox-fieldnotes-rebuild -- python3 scripts/benchmark-rebuild.py /absolute/path/to/new/Fieldnotes
```

The benchmark edits the generated sample temporarily and restores its Swift source. Use a separate fixture you are not editing concurrently.


### Fieldnotes rebuild results

| Debug executable workload | Direct Swift compiler | SwiftPM |
| --- | --- | --- |
| First build with separate empty scratch areas | 4.858 s | 6.615 s |
| Single-screen edit, median of five paired trials | 1.346 s | 0.926 s |
| Unchanged build | 1.297 s | 0.349 s |

The warm edit was 31% shorter on this Mac. Each edited binary contained the new title. RingoX now selects SwiftPM for newly generated Mac projects. Existing project configurations without a driver setting continue to select the direct compiler.

The integrated CLI also built, packaged, retained and verified three SwiftPM artifacts. Its compiler steps took 6.601 s for the first build, 0.917 s after editing the title, and 0.321 s with unchanged input. Final cache allocation was 97.2 MiB. The edit appeared in both later artifacts. See [raw samples](fieldnotes-rebuild-measurements.json).


## Fieldnotes tags and native RF² recovery

The Swift store fixture verified tag normalization, tag persistence, legacy notes with no tags, combined filtering and the identity of the two notes tagged `ideas`. Swift emitted `0110` for four notes. RingoX passed those bits to pinned native RF² 0.17.0, which confirmed two matches. The automated bridge checks also exercised incorrect counts and executable pin mismatch.

A Mac SwiftPM build compiled the tags starter through CachePlus in 7.055 seconds of compiler time, with 95.75 MiB allocated in the slot. The test killed the controller after the worker retained the signed app and before the build receipt was written. Two concurrent CLI resumes recovered one receipt, kept the same executable hash and created zero new build runs. A third resume found no pending lock. Strict signature verification passed on the retained app. This was a process crash on a disposable sample.

Executable SHA-256: `71f3e75252635966b615a3567076cf2a887e6b6c074b3f9266838eb20b1f0ba0`.

## Embedded Fieldnotes tag filtering

The SwiftPM scaffold embeds a C11 kernel emitted by the RF² Core reference backend. Both the Mac and unsigned iOS builds succeeded through CachePlus. The Mac binary exports the linked `rf2_eval` function. The Mac app saved and deduplicated `sprint, ideas, sprint`, showed only the matching note under the Sprint tag, and displayed the saved tags after relaunch. The Swift benchmark compared complete result lists, and all 130 Core fixtures matched the native RF² runtime and the reference evaluator.

The iOS executable declares iOS 16.0 as its minimum. USB reported an iPhone on iOS 16.7.16, but no current provisioning profile covered the test app. No install or on-device UI pass is claimed. [Benchmark and reproduction](RF2-TAGS.md).


## Grouped RF² tag queries

The kernel now checks each distinct tag set once per query. The result list uses the original note order. The native store tests and the optimized benchmark passed against a direct Swift scan, including canonically equivalent Unicode and absent tags. Both Mac and unsigned iOS 16 app builds passed through CachePlus. The 10,000-note query medians were 0.070 ms with shared tags and 0.155 ms with unique tags, compared with Swift's 0.426 ms and 0.440 ms. Index setup and benchmark methodology are recorded in the [RF² tag guide](RF2-TAGS.md).

Physical installation and UI acceptance are pending. No iPhone was visible over USB during this run. Xcode listed a single Personal Team, and no local profile covered the Fieldnotes bundle.
