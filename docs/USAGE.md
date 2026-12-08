# Use ringoX

Requirements: Node 22+, Python 3, Git. Native Mac/iPhone builds require the matching installed Xcode/Swift SDK. Physical USB inventory/install additionally requires clang, pkg-config, libimobiledevice and libplist. xtool is an optional external backend; it is not bundled or authenticated automatically.

```sh
git clone https://github.com/starkfiber/ringoX.git
cd ringoX
sh bin/ringox doctor
sh bin/ringox toolchain
```

## A native app

```sh
sh bin/ringox create --directory /absolute/NewApp --name NewApp --bundleID com.example.newapp --platform macos
sh bin/ringox plan --project /absolute/NewApp
sh bin/ringox build --project /absolute/NewApp --retainArtifact true
sh bin/ringox verify-app --app /absolute/NewApp/.apple-blueprint/artifacts/RUN_ID/NewApp.app
sh bin/ringox launch --platform macos --app /absolute/NewApp/.apple-blueprint/artifacts/RUN_ID/NewApp.app
```

`create --platform ios` creates an original SwiftUI/SwiftPM library starter for the pinned xtool backend. Set the reviewed xtool executable digest before building. Existing Xcode projects use a reviewed blueprint.json with projectFile, scheme, target and signing identity as needed. Consult doctor/plan output; source review is not a sandbox.

## Configure a disposable work volume

No disk is formatted or picked automatically. Configure a mounted dedicated volume using the included CachePlus-compatible bank or the installed CachePlus plugin. The bank reads `~/.config/cache/config.json`:

```json
{"volume":"/Volumes/Work Cache","limit_gb":150,"min_free_gib":40,"recover_to_gib":45}
```

The runner rejects an unmounted volume. These are soft bank limits, not a physical partition or a guarantee that other apps cannot fill the shared disk. Keep unique data elsewhere. The normal 40 GiB admission remains; a deliberately approved exact-project expiring policy is separate.

## Device preservation

Tools accept one JSON argument for complex inputs:

```sh
sh bin/ringox snapshot '{"project":"/absolute/App","udid":"DEVICE_ID","bundleID":"com.example.app","out":"/absolute/private/before.jsonl"}'
sh bin/ringox renewal-plan '{"app":"/absolute/App.app","expectedBundleID":"com.example.app","expectedTeamID":"TEAM_ID"}'
sh bin/ringox protect '{"mode":"container","before":"/absolute/private/before.jsonl","after":"/absolute/private/after.jsonl"}'
sh bin/ringox restore-plan '{"backupDirectory":"/absolute/private/data","manifest":"/absolute/private/manifest.json","destinationBundleID":"com.example.app"}'
```

Snapshot root defaults to Documents; Library is explicitly selectable. All selected paths/types/sizes are inventoried. Hashes cover small files within a 32 MiB total read budget; this is not a full archive checksum. The restore planner verifies declared file sizes/SHA-256 and rejects credentials/path traversal/symlinks. It plans only; no upload or overwrite occurs. Apple free signing still needs an Apple ID/profile and has expiry/app-count limits.

## Evidence and recovery

```sh
sh bin/ringox recover-build --project /absolute/App
sh bin/ringox recover-build --project /absolute/App --confirmRecover true
sh bin/ringox receipts '{"journal":"/absolute/App/.ringox/journal.jsonl","expectedHead":"SAVED_HASH"}'
sh bin/ringox bench '{"operation":"route","samples":10}'
sh bin/ringox workbench
```

Workbench is read-only literal-loopback HTTP, default port 8876. Use APPLE_BLUEPRINT_PORT for a different local port and APPLE_BLUEPRINT_PROJECT for the selected managed project. No hosted service, arbitrary file browsing or HTTP write API is supplied.
