# Your first native app with ringoX

This walkthrough produces an original SwiftUI macOS starter. You then use your coding agent or editor to turn that starter into your app. It does not require a paid ringoX account.

## Prepare the machine

1. Use a Mac with the installed Swift/Xcode toolchain for your target. Run `xcodebuild -version` and `swift --version` if you need to check them. RingoX does not download an SDK automatically.
2. Install Node 22+ and Python 3 using your normal trusted tool-management process. The shell launcher looks for a compatible Node runtime; `APPLE_BLUEPRINT_NODE` can select an explicit executable.
3. Choose an existing dedicated mounted work volume for disposable build output. Source and signing keys belong in persistent storage.
4. Keep at least 40 GiB physical free space for the normal build policy. The cache cap is separate from physical free space on a shared disk.

Already use CachePlus? Keep its reviewed configuration. For a new installation, create `~/.config/cache/config.json` with your actual mounted volume path:

```json
{
  "volume": "/Volumes/Work Cache",
  "limit_gb": 150,
  "min_free_gib": 40,
  "recover_to_gib": 45
}
```

This selects a volume; it does not create or format one. Never point a disposable job at the only copy of your work. [Full storage boundaries](../SECURITY.md).

## Get the toolkit

```sh
git clone https://github.com/starkfiber/ringoX.git
cd ringoX
sh bin/ringox doctor
sh bin/ringox toolchain
```

`doctor` reports observed tools and storage. If the volume is missing or space is below policy, resolve that condition before starting a build. Inspection and the help commands remain useful without a build environment.

## Create a new project

Choose a new folder; `create` refuses to overwrite an existing one.

```sh
mkdir -p "$HOME/Developer"
sh bin/ringox create --directory "$HOME/Developer/ReadingList" --name ReadingList --bundleID com.example.readinglist --platform macos
```

You get SwiftUI source, `Package.swift`, `blueprint.json`, an ignore file and `DESIGN-ACCEPTANCE.md`. The starter includes a sidebar, search, appearance controls and explicit loading/empty/error/retry previews. These are demo controls, not a live build dashboard.

## Review and build

```sh
sh bin/ringox plan --project "$HOME/Developer/ReadingList"
sh bin/ringox build --project "$HOME/Developer/ReadingList" --retainArtifact true
```

Proceed when the plan reports `ready: true`. Build output is placed in the configured CachePlus slot; `retainArtifact` promotes the selected deliverable into project-owned persistent storage. Source remains outside the cache.

The JSON result includes `status`, `sourceStable`, `worker.cacheUsage`, `worker.retainedArtifact` and a local `receiptPath`. A successful example reports `status: "built"`. It does not establish that the app’s behavior is correct.

## Verify and open the actual output

Copy the exact `worker.retainedArtifact` path returned by your build:

```sh
sh bin/ringox verify-app --app /absolute/path/from-the-build/ReadingList.app
sh bin/ringox launch --platform macos --app /absolute/path/from-the-build/ReadingList.app
```

Now check the real window. Try navigation, typing in search, resizing and each preview state. Use light/dark appearance and Reduce Motion when relevant. Do not enable a system-wide accessibility service merely to tick a checklist without the user’s approval.

## Turn the starter into your app

A useful first agent request:

> Inspect this ReadingList project with ringoX. Add a book title and reading-status model, a persistent list and an add-item sheet. Keep native navigation. Include empty, validation-error and loading states. Build it, then show which behaviors were actually tested.

Work one behavior at a time. The starter does not implement your data model, backend, purchases, analytics or App Store release.

## See recorded storage

```sh
APPLE_BLUEPRINT_PROJECT="$HOME/Developer/ReadingList" sh bin/ringox workbench
```

Open the loopback URL printed in the terminal. Use `APPLE_BLUEPRINT_PORT` if the default port is occupied. The workbench is read-only; it shows observed free space and recorded allocation, not a live peak or an OS-wide storage guarantee.

## If something stops

| Observation | Next step |
| --- | --- |
| Node unavailable | Install/select a working Node 22+ runtime; the launcher does not install one. |
| Missing tools/SDK | Install the intended trusted Apple toolchain separately, then rerun doctor. |
| Cache not mounted | Mount the configured volume; do not create a normal directory at a missing mount path. |
| Below free-space floor | Review/reclaim safe disposable output or verified offloads; do not remove unique data. |
| Project path already exists | Choose a new path, or inspect the existing project. |
| Build interrupted | Use `recover-build --project /absolute/project` to inspect supported recovery before retrying. |
| Device signing fails | Check the exact team/profile and Apple limits; never uninstall a backup-bearing app as a shortcut. |

Next: [iOS](IOS-WALKTHROUGH.md) · [Agent integration](INTEGRATIONS.md) · [Tools](TOOLS.md).

## Preview a starter before writing it

Add `--dryRun true` to the same `create` command you intend to run. Review the destination, engine and generated file list. To apply the reviewed plan, replace that flag with `--expectedPlanSHA256 DIGEST`, using the exact returned `planSHA256`. The parent directory must exist and the destination must be new.

In MCP or the JavaScript API, call `apple_create_app` with `dryRun: true`, then send the same project arguments and `expectedPlanSHA256` in a second call. You can also use the original one-step creation. Each generation includes a native acceptance checklist. For the design and tooling choices behind the workflow, see [the ecosystem comparison](ECOSYSTEM.md).


## Repeat Mac builds

New Mac starters set `macBuildDriver` to `swiftpm`. RingoX builds the named executable product from the generated `Package.swift` and keeps incremental output in the project's CachePlus slot. After editing a screen, run the same build command again. The receipt reports the selected driver. For an existing Mac starter, review `Package.swift` and explicitly choose `swiftpm` in `blueprint.json` to adopt that path. Use `swiftc` for the direct compiler. Dependency and plugin changes in a Swift package need the same review you would give executable build code.
