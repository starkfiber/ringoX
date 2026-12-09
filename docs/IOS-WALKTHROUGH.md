# Build toward an iPhone app

Choose the route that matches the project you actually have. Native iOS execution needs the matching installed SDK/toolchain; signing and physical-device acceptance are separate steps.

## Route A: a new SwiftUI / SwiftPM starter

```sh
sh bin/ringox create --directory /absolute/PhoneApp --name PhoneApp --bundleID com.example.phoneapp --platform ios
```

The starter has a SwiftPM library product for xtool, original SwiftUI source, `blueprint.json` and `xtool.yml` with `skipLSP: true`.

Install and review [xtool](https://github.com/xtool-org/xtool) through its official instructions. RingoX does not bundle or authenticate it. Use the installed version’s SDK/account workflow as required.

Pin the reviewed executable. For a bundled xtool app, RingoX covers both its wrapper and actual executable in the digest:

```sh
node --input-type=module -e 'import {findExecutable,executableDigest} from "./scripts/execution.mjs"; const tool=findExecutable("xtool"); if(!tool) throw Error("xtool unavailable"); console.log(executableDigest(tool));'
```

Add that digest as `xtoolSHA256` in the project’s `blueprint.json`. A raw hash of only the wrapper is not equivalent. Inspect the project and dependencies before authorizing execution.

```sh
sh bin/ringox plan --project /absolute/PhoneApp
sh bin/ringox build --project /absolute/PhoneApp --retainArtifact true
```

This is a build workflow, not account-free provisioning. Do not infer install readiness from an unsigned build.

## Route B: an existing Xcode app

Start with inspection, not a rewrite:

```sh
sh bin/ringox inspect --directory /absolute/ExistingPhoneApp
sh bin/ringox review-design --project /absolute/ExistingPhoneApp
```

After reviewing schemes, dependencies and build scripts, add an explicit `blueprint.json`:

```json
{
  "version": 1,
  "name": "ExistingPhoneApp",
  "bundleID": "com.example.existingphoneapp",
  "platform": "ios",
  "engine": "xcode",
  "projectFile": "ExistingPhoneApp.xcodeproj",
  "scheme": "ExistingPhoneApp",
  "target": "ExistingPhoneApp",
  "developmentTeam": "ABCDEFGHIJ",
  "allowProvisioningUpdates": false
}
```

Replace every example identity with your project’s actual values. Use your existing authorized account/team and selected signing configuration. Set provisioning-update behavior only after reviewing the intended Apple account operation.

```sh
sh bin/ringox plan --project /absolute/ExistingPhoneApp --sign true
sh bin/ringox build --project /absolute/ExistingPhoneApp --sign true --retainArtifact true
```

The supported wrapper platforms are macOS, iOS and iOS simulator. Do not label a watchOS/tvOS/visionOS scheme as qualified merely because it belongs to an Xcode workspace.

## Check signing before compiling

Connect and trust the iPhone, then run the local signing check. It uses the same tool as MCP and works with a managed iOS project before any artifact exists.

```sh
sh bin/ringox signing-preflight --project /absolute/PhoneApp
```

If more than one USB device is connected, add `--udid YOUR_DEVICE_ID`. In MCP, call `apple_signing_preflight` with `project` and the optional `udid`. The check reads cached Xcode team information, the local Keychain and the iPhone app inventory. It looks for a current development profile matching the bundle, team, iPhone and local signing identity. It returns counts and blocker codes without returning account or device identifiers.

| Blocker | What to check |
| --- | --- |
| `PERSONAL_TEAM_APP_LIMIT` | Three development apps are already visible. Use an enrolled team to keep those apps installed. |
| `SIGNING_TEAM_NOT_AVAILABLE` or `SIGNING_TEAM_NOT_SELECTED` | Check Xcode Settings → Accounts and the project's `developmentTeam`. |
| `MATCHING_DEVICE_PROFILE_MISSING` | Make an exact development profile available locally for this bundle, phone and signing identity. |
| `TARGET_ALREADY_INSTALLED` | Review the existing app with the separate renewal workflow. |
| `DEVICE_NOT_CONNECTED` or `DEVICE_INVENTORY_UNAVAILABLE` | Check USB, trust and unlock state. The probe uses `idevice_id` and `ideviceinstaller`. |

For a signed **Xcode** build intended for a specific iPhone, add `--udid YOUR_DEVICE_ID` to both `plan` and `build` with `--sign true`. RingoX blocks before starting a build when the preflight fails and checks again in the build worker. The preflight itself never provisions or installs. A ready result only establishes local evidence. Apple may still reject signing, and the xtool backend has its own account and identity requirements.

## Before physical installation

1. Connect/unlock/trust the selected device through the normal Apple workflow.
2. List devices and verify the resulting `.app`.
3. For an update, preserve user data independently and compare selected app/container evidence. A snapshot is an inventory with bounded hashes, not a full backup.
4. Confirm exact bundle ID, team and an unexpired matching profile.
5. Select the device/backend and explicitly confirm installation.

```sh
sh bin/ringox devices
sh bin/ringox verify-app --app /absolute/SignedApp.app
sh bin/ringox install '{"app":"/absolute/SignedApp.app","project":"/absolute/ExistingPhoneApp","udid":"YOUR_DEVICE_ID","expectedBundleID":"com.example.existingphoneapp","expectedTeamID":"ABCDEFGHIJ","backend":"libimobiledevice","confirmInstall":true,"update":true}'
```

`libimobiledevice` requires the installed native development libraries and compiler; `devicectl` uses installed Xcode and must be available for the selected device/OS. No backend automatically uninstalls or re-signs an app.

After an install callback completes, launch and test the actual app. Verify retained data, permissions and connected services separately. Signing success is not proof of working streaming, networking, UI or data restoration.

## Design for an iPhone, not a squeezed desktop

Use native navigation, touch targets and semantic text. Keep the main action obvious; reserve tabs for real top-level areas. Test empty/loading/error/retry states, safe areas, keyboard presentation and larger text. Read the [design guide](../skills/ringox/references/design.md) before adding decorative motion or custom controls.

[Return to the first-app guide](GETTING-STARTED.md) · [MCP/API setup](INTEGRATIONS.md).
