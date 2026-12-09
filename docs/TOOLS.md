# Tool reference

All tools share input validation across CLI, MCP and the local JavaScript client. Call `sh bin/ringox tools` for schemas. Complex inputs use one JSON object. Mutating operations require a reviewed target; annotations do not replace authorization.

## ringox_rf2_tag_check

Verify a bounded native tag-query result with a configured RF² executable. Supply a 0/1 mask from the filter; note contents and paths are not inputs.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| matches | string | yes |
| expectedCount | integer | yes |

## ringox_guide

Read a bundled native UI kit, host setup or integration guide. Local read-only content; no network, build or device mutation.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| topic | string (kit, hosts, start, ios, integrations) | yes |

## ringox_container_snapshot

Read-only USB inventory; bounded small-file hashes. Full data stays in a new local report, summary only returned.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| udid | string | yes |
| bundleID | string | yes |
| root | string | no |
| out | string | yes |

## ringox_renewal_plan

Inspect an already signed app and exact requested identity; plan renewal without changing profiles or devices.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| app | string | yes |
| expectedBundleID | string | yes |
| expectedTeamID | string | yes |

## ringox_protected_check

Compare saved app metadata and explicitly protected identities. Does not intercept other apps or users.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| before | string | yes |
| after | string | yes |
| protectedIDs | array | no |
| allowedUpdates | array | no |
| mode | string (apps, container) | no |

## ringox_restore_plan

Verify every declared local backup file and plan the exact data scope. Never uploads keys or overwrites files.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| backupDirectory | string | yes |
| manifest | string | yes |
| destinationBundleID | string | yes |

## ringox_entitlements_diff

Compare selected local entitlement objects; report changed keys and access-expansion leads without values.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| before | string | yes |
| after | string | yes |

## ringox_device_lease

Reserve, inspect or explicitly release a local per-device operation lease; never evicts uncertain ownership.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| udid | string | yes |
| action | string (acquire, status, release) | yes |
| token | string | no |
| confirmReconciled | boolean | no |

## ringox_receipt_audit

Verify a local operation hash chain. Optional expected head detects truncation; not a signed attestation.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| journal | string | yes |
| expectedHead | string | no |

## ringox_toolchain

Observe installed Xcode/Swift/SDKs/cache/device-library readiness; no downloads or authentication.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |


## ringox_benchmark

Measure bounded read-only synthetic/project inspection, hash or routing workloads; no capacity claims.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| operation | string (inspect, hash, route) | yes |
| project | string | no |
| file | string | no |
| samples | integer | no |

## ringox_release_export

Export only an explicit product allowlist into a new local folder after privacy/path checks. Never publishes.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| source | string | yes |
| manifest | string | yes |
| out | string | yes |

## ringox_release_plan

Check an exported Apple archive, signing evidence, Git revision and delivery prerequisites locally.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| archive | string | yes |
| channel | string (app-store-connect, mac-notary) | yes |
| signedApp | string | no |
| expectedTeamID | string | no |
| symbols | string | no |
| expectedEntitlementsSHA256 | string | no |
| requirePrivacyManifest | boolean | no |

## ringox_release_stage

Promote the archive into private durable release storage using the reviewed plan SHA-256.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| archive | string | yes |
| channel | string (app-store-connect, mac-notary) | yes |
| signedApp | string | no |
| expectedTeamID | string | no |
| symbols | string | no |
| expectedEntitlementsSHA256 | string | no |
| requirePrivacyManifest | boolean | no |
| id | string | yes |
| planSHA256 | string | yes |

## ringox_release_deliver

Explicitly submit the staged Apple archive or reconcile an interrupted delivery using its exact plan SHA-256. Performs Apple network calls.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| id | string | yes |
| planSHA256 | string | yes |
| rf2 | boolean | no |

## ringox_release_status

Verify the retained release bytes and return a redacted local delivery receipt or pending state.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| id | string | yes |

## ringox_release_staple

Staple and validate a notarization ticket on a new copy of the matched signed Mac app.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| id | string | yes |
| planSHA256 | string | yes |
| signedApp | string | yes |
| expectedTeamID | string | yes |

## apple_recover_build

Inspect or explicitly recover a completed retained build after controller interruption; refuses live owners, changed sources/artifacts and unknown output. Never rebuilds.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| confirmRecover | boolean | no |

## apple_route

Select Apple engineering references with matching reasons.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| task | string | yes |

## apple_inspect_project

Read configuration and heuristic findings for a user-selected local project. Does not compile or modify it.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| directory | string | yes |

## apple_sha256

Stream SHA-256 for a selected local file; optional expected digest. Does not check Apple signing.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| file | string | yes |
| expected | string | no |

## apple_doctor

Check actual local tool availability, physical space and CachePlus admission. Does not install or authenticate.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |


## apple_create_app

Preview or create the Fieldnotes SwiftUI starter in a new directory. Use dryRun to inspect the exact files and expectedPlanSHA256 to bind creation to that plan. Compilation is a separate tool.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| directory | string | yes |
| name | string | yes |
| bundleID | string | yes |
| platform | string (macos, ios) | yes |
| dryRun | boolean | no |
| expectedPlanSHA256 | string | no |

## apple_signing_preflight

Check local Xcode teams, USB app capacity, development identity and an exact profile for a physical iPhone before building. Never provisions, signs or installs.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| udid | string | no |

## apple_build_plan

Plan a managed macOS, Xcode or xtool iOS build without executing it; identify missing tools and low-space gates. Pass udid to require local device signing readiness before a signed Xcode build.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| configuration | string (debug, release) | no |
| sign | boolean | no |
| retainArtifact | boolean | no |
| udid | string | no |

## apple_build

Execute a reviewed managed project build through CachePlus and retain a local receipt. Can run project build scripts/dependencies; requires trusted source and current user build authorization. Does not install an app. Signing is opt-in and xtool may rewrite identity.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |
| configuration | string (debug, release) | no |
| sign | boolean | no |
| retainArtifact | boolean | no |
| udid | string | no |

## apple_devices

Bounded xtool device discovery, with no waiting, authentication or installation.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |


## apple_design_review

Review bounded Swift source for native-interface leads and list visual acceptance checks. Never claims UI quality or accessibility from pattern matches.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| project | string | yes |

## apple_verify_app

Verify an existing .app signature, identity and profile expiry locally. No re-signing, installation or profile renewal.

Read-only operation.

| Parameter | Type | Required |
| --- | --- | --- |
| app | string | yes |

## apple_install

Install an already signed iOS .app only after expected bundle/team and unexpired profile checks. Select a device backend explicitly. Never uninstalls or re-signs; data preservation still requires actual testing.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| app | string | yes |
| expectedBundleID | string | yes |
| expectedTeamID | string | yes |
| udid | string | yes |
| backend | string (devicectl, libimobiledevice) | yes |
| confirmInstall | boolean | yes |
| project | string | no |
| update | boolean | no |

## apple_launch

Request launch of a verified local Mac .app, or an explicitly identified iOS app through xtool. Does not claim the UI rendered or worked.

May create local output or change an explicitly selected target.

| Parameter | Type | Required |
| --- | --- | --- |
| platform | string (macos, ios) | yes |
| app | string | no |
| bundleID | string | no |
| udid | string | no |
