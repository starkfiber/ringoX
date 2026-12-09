<p align="center"><img src="assets/hero.svg" alt="ringoX — Your idea. A native app. Apple app workflows for people and coding agents." width="100%"></p>

<p align="center"><strong>Build native Apple apps with your coding agent.</strong><br>SwiftUI starters, practical engineering guidance and local tools—connected through CLI, MCP and JavaScript.</p>

<p align="center"><a href="docs/GETTING-STARTED.md">Get started</a> · <a href="docs/IOS-WALKTHROUGH.md">iPhone walkthrough</a> · <a href="docs/INTEGRATIONS.md">Connect your agent</a> · <a href="docs/TOOLS.md">Tool reference</a> · <a href="docs/QUALIFICATION.md">Tested scope</a></p>

## Make the idea tangible

You have an app idea. Your agent can write code. The awkward part is connecting that code to the right native project, installed tools, build outputs and device checks.

**RingoX gives that work a repeatable path.** Create a real SwiftUI starter, inspect an existing app, review the build plan, compile through a guarded cache, and verify the resulting artifact. Use the same tools yourself or give them to your coding agent.

It is a good fit for:

- **App creators:** turn a small, clear idea into a native project you can open and refine with an agent.
- **Apple developers:** keep your existing source and architecture while adding explicit local build and verification steps.
- **Agent builders:** compose 25 structured tools through stdio MCP or a local JavaScript API.

## A clearer way into native development

<img src="assets/product-overview.jpg" alt="RingoX product walkthrough with a real SwiftUI starter and recorded build result." width="100%">

[First session](docs/GETTING-STARTED.md) · [Native UI kit](docs/NATIVE-KIT.md) · [Linux / Windows](docs/HOSTS.md) · [MCP / API](docs/INTEGRATIONS.md)

## See the native starting point

<img src="assets/fieldnotes-mac.png" alt="Actual SwiftUI starter compiled with ringoX, showing sidebar navigation, search, native controls and a ready state." width="100%">

*Actual Fieldnotes Mac sample, with an edited qualification note visible. The six-file kit includes local persistence, create/edit, search, favorites, completion, confirmed deletion and native settings. iPhone uses tabs and stack navigation; Mac uses a split workspace. [Explore the UI kit →](docs/NATIVE-KIT.md)*

## Build an app, not just an empty window

**Fieldnotes Native Kit** is included in every new iPhone or Mac project. Shared model/store, platform-specific navigation, eight reusable patterns, semantic typography and restrained reduced-motion-aware feedback. Six focused Swift files are copied into your project, with no package service or hosted account.

```sh
sh bin/ringox guide --topic kit
sh bin/ringox guide --topic hosts
```

The same guides are callable through **`ringox_guide`** in MCP and JavaScript. The kit response includes a machine-readable component/token catalog. [Design contract](docs/NATIVE-KIT.md) · [Token catalog](docs/native-kit.json) · [Source](templates/native)

[Verify Fieldnotes tags with the RF² bridge](docs/RF2-TAGS.md)

## Develop from Linux and Windows, too

xtool supports iOS development from Linux and Windows through WSL. Generate the RingoX SwiftPM iOS starter, then follow the official xtool SDK/build/device workflow on that host. RingoX's guarded build/install route is qualified on macOS; Linux/WSL execution remains a separate qualification step. Native Windows shell/cache execution is not claimed. Mac visual acceptance requires a Mac.

[Linux & Windows walkthrough →](docs/HOSTS.md) · [Upstream xtool setup](https://xtool.sh/documentation/xtool/installation-linux/)

## See what the starter will create

```sh
sh bin/ringox create --directory "$PWD/Fieldnotes" --name Fieldnotes --bundleID com.example.fieldnotes --platform macos --dryRun true
```

Review the generated file list, then rerun with `--expectedPlanSHA256` and the returned digest in place of `--dryRun true`. The original one-command creation is also available. This works through the CLI, MCP, and JavaScript API.

[Ten upstream projects and what RingoX learned](docs/ECOSYSTEM.md)

## Your first useful session

### 1. Get the toolkit

Download the checked source archive and its SHA-256 file from [GitHub Releases](https://github.com/starkfiber/ringoX/releases/tag/v3.0.0-rc.1), or clone the release tag below.

```sh
git clone --branch v3.0.0-rc.1 https://github.com/starkfiber/ringoX.git
cd ringoX
sh bin/ringox doctor
```

Use **Node 22+ and Python 3**. Native builds also need the matching installed Apple tools and a configured mounted disposable cache volume. [Set up those prerequisites first →](docs/GETTING-STARTED.md#prepare-the-machine)

### 2. Connect your agent—or use the terminal

For Codex:

```sh
codex plugin marketplace add starkfiber/ringoX
codex plugin add ringox@ringox
```

Reload your client’s tools, then give it a concrete task:

> Use ringoX to create a native macOS reading-list app in a new folder. Inspect my tools first. Keep source outside the disposable cache. Add an empty state, search and a retry state. Show me the build result, then check the actual app window.

Prefer the CLI? With prerequisites ready:

```sh
mkdir -p "$HOME/Developer"
sh bin/ringox create --directory "$HOME/Developer/ReadingList" --name ReadingList --bundleID com.example.readinglist --platform macos
sh bin/ringox plan --project "$HOME/Developer/ReadingList"
sh bin/ringox build --project "$HOME/Developer/ReadingList" --retainArtifact true
```

The build result returns the **retained artifact path**. Verify and launch that exact app; do not guess a run ID. [Complete create → build → launch walkthrough →](docs/GETTING-STARTED.md)

### 3. Keep developing the real app

Ask the agent to inspect the source, choose the matching guide and implement one useful behavior at a time. Run `review-design` for source review leads, then test what the person using the app will actually see. Native controls and a clean build are a foundation, not a finished product.

## Three interfaces, one tool contract

| Interface | Use it for | Start here |
| --- | --- | --- |
| **CLI** | Interactive development and explicit local commands | `sh bin/ringox --help` |
| **MCP** | Structured function/tool calling from compatible agents | `sh scripts/launch-mcp.sh` |
| **JavaScript API** | Your own scripts, wrappers and repeatable workflows | `import { callTool } from './scripts/client.mjs'` |

```js
import { callTool, listTools } from './scripts/client.mjs';

const tools = await listTools();
const route = await callTool('apple_route', {
  task: 'SwiftUI navigation and persistence'
});
console.log(tools.length, route);
```

The JavaScript client and CLI share the MCP tool dispatcher’s input validation. Existing `apple_*` tool names remain compatible; the additional `ringox_*` operations cover preservation, coordination and evidence. [Client setup, API examples and error handling →](docs/INTEGRATIONS.md)

## What the tools let you do

| Your task | RingoX workflow |
| --- | --- |
| Start a native app | Create a new SwiftUI project; inspect tools; review plan; build; verify; launch. |
| Work on an existing app | Inspect configuration and source; keep its architecture; describe the reviewed Xcode target in `blueprint.json`. |
| Renew an iPhone app carefully | Check exact bundle/team/profile, snapshot the selected container, install explicitly, compare preservation evidence. |
| Give an agent useful functions | Connect 31 tools with descriptions, parameter schemas and explicit operation boundaries. |
| Avoid repeating a completed build | Inspect supported interrupted runs and adopt only a checked retained result. |
| Understand build storage | Route selected generated output through CachePlus and inspect recorded allocation in the local workbench. |
| Review data and access changes | Compare protected-app metadata, container inventories and entitlement keys; verify a local restore plan. |
| Prepare a reviewed public release | Export an explicit local file allowlist and review it before publishing. |

[All 31 tools and their parameters →](docs/TOOLS.md) · [Build-to-upload release guide →](docs/RELEASE.md)

## Skills that help shape the app

The plugin includes **one ringoX skill with six bundled guides**:

| Guide | What it teaches |
| --- | --- |
| [Native interface design](skills/ringox/references/design.md) | Navigation, hierarchy, typography, interaction states, motion and visual acceptance. |
| [Engineering](skills/ringox/references/engineering.md) | State ownership, async work, persistence, debugging and scoped implementation. |
| [Platforms](skills/ringox/references/platforms.md) | Adapt layout and input for the Apple platform family. |
| [Framework selection](skills/ringox/references/frameworks.md) | Choose APIs and capabilities from the product requirement. |
| [Verification](skills/ringox/references/verification.md) | Separate source review, compilation, installation and real behavior checks. |
| [Firmware boundaries](skills/ringox/references/firmware.md) | Plan read-only inspection and preserve evidence before device changes. |

A keyword router helps find relevant references. The guides are instructions for the agent; they are not an autonomous UI designer or a replacement for platform testing.

## What is supported?

| Area | Execution today | Guidance |
| --- | --- | --- |
| macOS | Included SwiftUI starter and installed Swift compiler; selected native UI checks exercised | Native layout, state, search, appearance and accessibility review |
| iOS | SwiftPM through reviewed/pinned xtool, or selected existing Xcode projects; selected physical iPhone workflows exercised | App structure, signing, device preservation and native interaction |
| iPadOS | Requires project and device qualification for the selected route | Adaptive layouts and input patterns |
| watchOS, tvOS, visionOS | No qualified target-specific execution route in this release | Platform-specific design and verification considerations |
| Other hosts/clients | Compatible stdio MCP clients can connect; native-build qualification is on macOS | No blanket Windows/Linux Apple-build claim |

iPhone installation still follows Apple’s account, certificate, provisioning and app-count limits. RingoX does not bypass signing. [iOS setup and an existing-project example →](docs/IOS-WALKTHROUGH.md)

## Why this workflow—and what is actually faster?

RingoX reduces repeated glue work: a ready project structure, reusable environment checks, one validated tool interface and supported recovery without rebuilding a completed retained artifact. It also makes the cache/source boundary explicit.

| Recorded local example | Result |
| --- | --- |
| Fieldnotes Mac sample build | **4.635 seconds** end-to-end for the build operation |
| Unsigned iOS sample build | **9.128 seconds**; not physical-device acceptance |
| Cache allocation recorded at completion | **67.89 MiB**; not a peak-memory or peak-storage measurement |
| Source checks | Before/after fingerprints matched |
| Output | Retained app; strict ad-hoc signature checked; selected native controls exercised |

This is one Apple Silicon Mac run after prerequisites were installed. **No controlled end-to-end time-saving percentage or faster-than-xtool compile claim has been measured.** [Method, raw routing samples and qualification scope →](docs/QUALIFICATION.md)

### Why use it alongside xtool, Xcode or CI tools?

xtool supplies a build/device foundation; Xcode supplies Apple’s full IDE. RingoX adds a consistent agent-facing workflow around local native development. It is especially useful when you want the same named operations in a terminal, agent and script—with explicit cache admission and evidence you can inspect. [Compare the layers →](docs/COMPARISON.md)

## Local tools, explicit destinations

RingoX has no hosted account or telemetry backend. Source, credentials, signing material, app state and unique deliverables stay outside the disposable cache. Your selected AI client’s model connections, prompts, tool results and retention follow that client’s settings.

The local workbench is read-only. It displays observed storage and the latest selected project’s recorded build allocation; it does not relocate macOS swap or make the entire computer’s storage automatically purgeable.

## Build on it

- [Getting started](docs/GETTING-STARTED.md): a complete first session and common setup fixes.
- [iOS walkthrough](docs/IOS-WALKTHROUGH.md): SwiftPM/xtool and existing Xcode projects.
- [Integrations](docs/INTEGRATIONS.md): Codex, compatible MCP clients and JavaScript.
- [Team workflows](docs/TEAM-WORKFLOWS.md): project configuration, reproducibility and responsible scaling.
- [Tool reference](docs/TOOLS.md): exact schemas and operation types.
- [Contributing](CONTRIBUTING.md) · [Security boundaries](SECURITY.md) · [MIT license](LICENSE).

The product page lives in `site/` and can be previewed on localhost. There is no notarized app download or hosted fleet service in this release. Current version: **3.0.0-rc.1**. Independent of Apple Inc.; original upstream work remains credited, including the bundled MIT CachePlus runner.
