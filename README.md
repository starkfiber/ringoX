<p align="center"><img src="assets/hero.svg" alt="ringoX — Build. Verify. Renew. Keep control." width="100%"></p>

<p align="center"><strong>Native Apple workflows for people and agents.</strong><br>CLI · MCP · Codex skill · Local first · MIT</p>

ringoX makes native development inspectable: prepare a project, build in a guarded disposable cache, verify the resulting identity, and perform explicit device operations with local evidence. The V3 beta adds ten data-preservation, coordination and release tools.

## Start here

```sh
git clone https://github.com/starkfiber/ringoX.git
cd ringoX
sh bin/ringox doctor
sh bin/ringox --help
```

Requires **Node 22+**, Python 3 and the toolchain for your target. A build requires an explicitly configured mounted cache volume. iPhone work requires an authorized signing team/profile and supported USB tooling. Free provisioning limits still apply. No account or signing bypass is provided.

Follow [setup and usage](docs/USAGE.md), then consult [capabilities](docs/CAPABILITIES.md) and [qualification](docs/QUALIFICATION.md).

## A practical workflow

1. Inspect installed tools and physical space with `doctor`.
2. Create a new starter, or inspect your existing project and its script/dependency trust boundary.
3. Review `plan` before `build`. Generated outputs use CachePlus; source and keys stay outside it.
4. Verify a signed app’s exact bundle and team before installing. Snapshot data and protect unrelated apps.
5. Launch and test the actual app. A build or installation receipt alone is not a working-user-flow claim.

```sh
sh bin/ringox create --directory /absolute/new-project --name Demo --bundleID com.example.demo --platform macos
sh bin/ringox plan --project /absolute/new-project
sh bin/ringox build --project /absolute/new-project --retainArtifact true
sh bin/ringox workbench
```

The read-only local workbench shows actual physical free space and the latest selected project’s recorded cache allocation. Set `APPLE_BLUEPRINT_PROJECT` to that project before starting; `APPLE_BLUEPRINT_PORT` selects a loopback port. These compatibility variable names remain supported.

![Local workbench showing recorded cache allocation](assets/ringox-workbench.jpg)

The screenshot shows a real local test run. Figures are observations, not reserved disk capacity.

## Ten V3 additions

| Tool | What it adds |
| --- | --- |
| Container snapshots | Read-only USB inventories and bounded small-file hashes. |
| Renewal planning | Check exact signed identity before touching a device. |
| Protected-app checks | Compare selected app identities or container inventories. |
| Restore planning | Check declared backup files against SHA-256; no silent writes. |
| Entitlement review | Review changed capability keys without disclosing values. |
| Device leases | Coordinate RingoX writers; hold uncertain completion for reconciliation. |
| Receipt journals | Audit a local hash chain; pin a head to detect tail truncation. |
| Toolchain diagnostics | Observe actual Swift, Xcode, SDK and USB prerequisites. |
| Bounded benchmarks | Raw samples and percentiles for selected read-only workloads. |
| Release exports | Export an explicit product allowlist to a new local folder. |

## Use from an agent

```sh
codex plugin marketplace add starkfiber/ringoX
codex plugin add ringox@ringox
```

For a local checkout, use its absolute path as the marketplace source. Restart/reload the agent’s plugin connection after installation. The server exposes **23 MCP tools**: 13 compatible `apple_*` operations and 10 `ringox_*` additions. Launch it with `sh scripts/launch-mcp.sh`; configure your MCP client to run that command from this checkout. The skill is `skills/ringox/SKILL.md`.

## Where it fits

Use ringoX for explicit agent-assisted native work, cautious app renewal and reviewable local build receipts. Use xtool for its underlying iOS toolchain, Xcode for Apple’s full IDE workflow, and established CI tooling for your delivery pipeline. See the [comparison](docs/COMPARISON.md); no universal speed or feature-superiority claim is made.

**This is a qualified local beta, not a blanket six-platform production certification.** Native macOS compilation and selected iPhone workflows have been exercised; broader targets and fresh-machine installation remain separately recorded gates. There is no hosted backend and no automatic upload of source, files or receipts.

## Contribute

Read [CONTRIBUTING](CONTRIBUTING.md), [security boundaries](SECURITY.md) and the [license](LICENSE). CachePlus’s bundled runner retains its own MIT attribution under `vendor/cacheplus/`. Independent of Apple Inc. Original upstream tools remain credited; ringoX is not an xtool fork or a claim to reimplement every xtool capability.
