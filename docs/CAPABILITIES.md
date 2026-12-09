# Capability and toolchain map

| Route | Backend | Scope |
|---|---|---|
| macOS starter | installed Swift compiler | Simple native SwiftUI app, ad-hoc development signing |
| Existing Apple project | installed Xcode | Reviewed app target/scheme; no automatic dependency resolution |
| iOS SwiftPM starter | pinned external xtool | Library-product build with explicit SDK/tool pin |
| Legacy physical iPhone | public libimobiledevice APIs | USB Developer-mode install, HouseArrest inventory, exact identity/profile preflight |
| Modern device route | selected devicectl backend | Uses installed Xcode; availability must be tested on the selected OS/device |
| Agent integration | CLI / stdio MCP / JavaScript | 25 shared tools, prompts/resources, strict argument validation and local evidence |
| Storage | external or bundled MIT CachePlus bank | Explicit mounted disposable volume; no source/keys/chat relocation |

Guidance covers macOS, iOS, iPadOS, watchOS, tvOS and visionOS. Native qualification is local macOS/iPhone; no independent six-platform/device certification is implied. Windows bank execution is unsupported; Linux/Windows Apple-build paths require upstream toolchain qualification. The Apple release adapters accept signed exports and require separate live-account qualification. Account-free device signing, certificate revocation, automatic app uninstall and arbitrary shell tools remain outside scope.

## Preservation and coordination tools

1. Read-only container snapshots with explicit hash coverage.
2. Same-identity renewal planning and profile-expiry inspection.
3. Protected app metadata and container comparisons.
4. Verified local restore plans that reject traversal/keys/symlinks.
5. Entitlement-key diffs requiring review for access changes.
6. Per-device leases; unknown completion is never silently retried.
7. Chained local operation receipts and expected-head audits.
8. Actual installed toolchain/SDK/library readiness.
9. Bounded repeatable read-only benchmarks with raw samples.
10. Explicit allowlist exports with path/privacy screening and no automatic publication.

Acceptance and benchmark evidence must identify which checks executed. User-reported visual acceptance is different from automatic speech/GUI measurement. A file hash proves byte identity, not usability or restoration by itself.
