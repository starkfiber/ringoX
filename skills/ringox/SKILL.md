---
name: ringox
description: Build and verify native Apple apps with local storage guards, device preservation, signing checks, restore plans, benchmarks and evidence. Use for RingoX or native Apple engineering.
---

# ringoX · 林檎

Design, build and verify a native app while keeping control of files and devices. Start from the existing project and the user's chosen design. Guidance covers Apple platforms; executed support is documented per target, not inferred from templates.

## Use the tools

Run `ringox doctor` and `ringox toolchain` (or the corresponding MCP tools). Inspect the selected project before changing source. For a new app use `create`, then `plan`, `build --retainArtifact true`, `verify-app` and `launch`. Native builds require existing appropriate SDKs/toolchains. No silent download, account login or certificate revocation.

Thirteen compatible `apple_*` MCP operations provide native routing, inspection, creation, build, recovery, signing verification, installation and launch. Ten `ringox_*` operations add V3 preservation and evidence workflows. Read [usage](../../docs/USAGE.md) for exact commands and [capabilities](../../docs/CAPABILITIES.md) for tested limits.

## Renew or restore an existing phone app

1. Read the exact app identity and profile expiry with `ringox_renewal_plan`.
2. Inventory the selected app container with `ringox_container_snapshot`; reports remain local and summaries state hash coverage. Keep keys/profiles out of snapshots intended for publication.
3. Record protected installed app metadata. Never remove a backup-bearing app to free a signing slot. Remove a disposable app only with specific user authorization and preserve its needed data first.
4. Build/sign only with the existing explicitly authorized identity. `apple_install` checks the exact bundle/team/profile/version, takes a local per-device operation lease and uses Developer package mode on the qualified legacy USB path. It never uninstalls or re-signs implicitly.
5. Compare protected app metadata and before/after container snapshots with `ringox_protected_check`. A path/size check is not a full large-file checksum. For local backups use `ringox_restore_plan` before any separate authorized data write; credentials require a separately reviewed path.
6. Test launch and the actual user task. An installer Complete response is not proof of rendering or a network stream. Record failures and retry only when a cause changed.

Leases coordinate this plugin's own operations, not other apps, computers or humans. Never evict uncertain or expired ownership automatically. An unknown install completion holds its lease until explicitly reconciled.

## Storage and recovery

Use CachePlus for disposable compiler output. The mounted volume must be explicitly selected; a shared APFS quota adds no physical SSD capacity. Keep source, Git, credentials, chat data, app containers and sole unique artifacts out of cache. Default physical free-space floor is 40 GiB. A user-approved owner-only exact-project policy may provide a bounded expiring exception; never invent approval. Tools that ignore cache paths need explicit generated-output routing.

`apple_recover_build` may adopt a completed retained artifact after a controller interruption only when source/artifact hashes and dead ownership match. It never recompiles or deletes uncertain work. General power-loss recovery is not implied. Journal verification is a hash identity check, not a signature or security attestation.

## Native design and evidence

Use native controls, semantic type/materials, accessible labels, responsive navigation and deliberate empty/loading/error/retry states. Respect Reduce Motion and user appearance choices. Inspect the real rendered app; do not infer quality from source patterns. Do not switch on system-wide speech or accessibility features unless the user wants that test. Record user acceptance separately from automated observations.

Benchmarks measure only the named bounded workload and preserve raw samples. Do not claim compiler superiority or enterprise scale from a tiny fixture. Public exports require an explicit product allowlist, disclosure review and matching user authorization. Private evidence, device IDs, keys, profiles and app data remain local. No Memory, telemetry or hosted-site upload is part of this workflow; an AI client's own data handling still applies to results you choose to send it.

## Native Kit and host setup

Use `ringox_guide` with `topic: "kit"` for the Fieldnotes source map, native navigation, motion/accessibility contract and token catalog. `apple_create_app` copies six original Swift files into a new project; it never overwrites one. iOS targets 16+, Mac 15+. Read `topic: "hosts"` for Linux and Windows/WSL development through upstream xtool; do not report RingoX's macOS-only execution gate as cross-host qualification. The remaining topics are `start`, `ios` and `integrations`. The bundled guides are local read-only data, not permission to install software, accept terms or send credentials.

For a reviewed scaffold, call `apple_create_app` with `dryRun: true`. Present the resolved destination, platform and file list, then use the same inputs with `expectedPlanSHA256` when creation is authorized. Read the generated DESIGN-ACCEPTANCE.md before UI verification.
