# Release an Apple app with ringoX

## 1. Build and export once

Run an approved RingoX build through CachePlus. For App Store Connect, export a signed distribution IPA from an Xcode archive. For macOS direct distribution, create a ZIP containing a single Developer ID-signed app and retain the original signed app. RingoX takes exported artifacts as input. Keep source, signing keys and promoted release evidence outside the disposable volume.

## 2. Review the exact artifact

For iOS, set the local App Store Connect configuration with `RINGOX_ASC_KEY_ID`, `RINGOX_ASC_ISSUER`, and `RINGOX_ASC_APP_ID`. Use an existing Apple API key file in an altool-supported key directory. For macOS, use an existing Keychain profile via `RINGOX_NOTARY_PROFILE`. RingoX hashes the configuration identity into its plan and does not emit the key, account identifiers or credential output. Configuration discovery does not prove the account is authorized.

```sh
sh bin/ringox release-plan '{"project":"/absolute/project","archive":"/absolute/export/MyApp.ipa","signedApp":"/absolute/export/MyApp.app","expectedTeamID":"ABCDEFGHIJ","channel":"app-store-connect","requirePrivacyManifest":true}'
```

The plan checks Git status, archive identity, signature, team and distribution entitlements. Pass `symbols` to require matching Mach-O UUIDs and `expectedEntitlementsSHA256` to catch changes from a reviewed baseline. Privacy-manifest presence is a project-selected gate, not a compliance determination. Supply distribution-signed app bytes matching the export. The recorded Git revision is the planning checkout and does not attest how an externally exported archive was built.

### TestFlight preflight

RingoX reads the Mach-O build command from every executable slice. As checked on 2026-12-09, Apple requires an iOS 26 SDK or later and an iOS 13 or later deployment target for iOS uploads. The deployment target is independent of the build SDK. Simulator builds, missing device metadata and a too-old SDK block the release plan even on a Mac with a newer Xcode installed. Recheck Apple's requirements before a new release. [Apple upload requirements](https://developer.apple.com/support/upcoming-requirements/)

Confirm the app exists in the intended App Store Connect account and the authorized team can upload. Keep the selected build number unique. Record the signed archive hash before the first submission, then distinguish delivery received, processing complete and internal TestFlight available. Use App Store Connect's build upload history to review failures and warnings. [Apple build history and diagnostics](https://developer.apple.com/help/app-store-connect/manage-builds/view-builds-and-metadata/)

## 3. Stage once, submit or reconcile

Call `release-stage` with the same plan arguments, a new stable `id` and the exact reviewed `planSHA256`. The staged archive sits under the project's private `.ringox/releases` directory, outside CachePlus, and is checked again before each delivery. Stage is separate from network delivery.

```sh
sh bin/ringox release-status --project /absolute/project --id ios-1
sh bin/ringox release-deliver --project /absolute/project --id ios-1 --planSHA256 REVIEWED_PLAN_SHA256 --rf2 true
```

Call delivery only with authorization for that artifact and Apple destination. Repeat the delivery command to reconcile a pending run. If the local process stops after submission starts, RingoX rechecks provider status and never automatically sends the artifact again. An iOS upload without a matching delivery ID stays pending operator reconciliation. macOS can reconcile a unique notarization history entry named by the archive hash. Ambiguous or unrecognized results stay pending. RingoX does not submit apps for App Review or distribute to TestFlight groups.

For an accepted macOS receipt, call `release-staple` with the same project, ID and digest, plus the original signed app and team. RingoX matches the signed bytes, copies the app into the release directory and staples and validates the copy.

## 4. Read the evidence

The CLI operations have matching MCP tools in [the tool reference](TOOLS.md). `release-status` rehashes the local archive and returns a redacted receipt if completed. It also shows the upload-attempt count, staging and submission timestamps, and the last normalized provider state and check time. Raw provider diagnostics remain with Apple’s tools or App Store Connect. The receipt pins the artifact and plan without returning provider IDs. With `--rf2 true`, RingoX requires the configured, hash-pinned RF² runtime to verify the approval and artifact match before delivery.

The status output also exposes a ready-to-pass BASTION `bastionPlan`. Send only that numeric object to `harness_plan` as its `plan`. The three checks mean verified archive integrity, committed receipt presence and verified RF² evidence. Approve its exact digest through the local BASTION workflow, then run and verify the bounded plan. BASTION's result checks those numeric inputs and does not authorize Apple delivery.

## Qualification

The release regression suite kills a real locked worker after a disposable loopback provider accepts the bytes, races two resumes, confirms one provider submission and one receipt, replays the same receipt, and refuses a modified retained archive. Run `node --test tests/release.test.mjs`. The optional WhatIF status probe is a bounded read-only request to the local test service.

The release adapters still need qualification with an authorized App Store Connect and Developer ID account. A loopback recovery pass does not establish Apple-side deduplication, power-loss durability, TestFlight readiness or successful notarization.
