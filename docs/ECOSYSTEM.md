# Ten GitHub projects that inform RingoX

This shortlist is ranked by relevance to the native prototype workflow. It covers build tools, project generation, SwiftUI skills, testing and release. The comparison uses upstream documentation and source descriptions.

| Rank | Project | What it already does | How RingoX should use the idea |
| --- | --- | --- | --- |
| 1 | [MobileBuildMCP](https://github.com/getsentry/MobileBuildMCP) | CLI and MCP for Apple build, test and device workflows | Keep local CLI and agent inputs aligned. Use its simulator workflow as a reference for future run and UI evidence. |
| 2 | [xtool](https://github.com/xtool-org/xtool) | SwiftPM iOS development from macOS, Linux and Windows through WSL | Keep the portable SwiftPM starter and the explicit toolchain pin. |
| 3 | [Tuist](https://github.com/tuist/tuist) | Project generation, dependency graphs and build reuse | Measure incremental rebuilds before designing a new cache. |
| 4 | [XcodeGen](https://github.com/yonaskolb/XcodeGen) | Xcode projects from declarative YAML or JSON | Preview a small input and enumerate exactly what it generates. |
| 5 | [SwiftUI Pro by Paul Hudson](https://github.com/twostraws/SwiftUI-Agent-Skill) | Agent guidance for SwiftUI API choices, design, performance and accessibility | Ship a focused native acceptance checklist beside generated code. |
| 6 | [SwiftUI Expert by Antoine van der Lee](https://github.com/AvdLee/SwiftUI-Agent-Skill) | Task-specific SwiftUI references and review guidance | Route agents to the specific guide required by the task. |
| 7 | [Maestro](https://github.com/mobile-dev-inc/maestro) | Readable UI flows and MCP-driven interaction | Express a prototype's acceptance as repeatable user actions. Simulator and physical iPhone acceptance have different tool requirements. |
| 8 | [Appium MCP](https://github.com/appium/appium-mcp) | Agent-driven app interaction and element lookup | Use stable accessibility identifiers in generated controls and record actual interactions. |
| 9 | [fastlane](https://github.com/fastlane/fastlane) | Build, signing and release automation | Keep publishing distinct from project generation and compilation. |
| 10 | [Emasoft iOS App Authoring](https://github.com/Emasoft/emasoft-complete-ios-app-authoring) | Agent workflow documentation and integration with specialist MCP servers | Make the first session self-contained and link the operator to the appropriate tool at each step. |

## Implemented in RingoX

- The existing `apple_create_app` call accepts `dryRun: true` and returns the resolved target, engine, file list, byte counts, and hashes without writes.
- Pass the returned `planSHA256` as `expectedPlanSHA256` to create exactly the reviewed scaffold. Changes to the path, configuration or template bytes invalidate the plan.
- The same operation works through CLI, MCP and the JavaScript client. Existing one-step creation works with the original input.
- The starter includes a hands-on acceptance checklist. The generated project remains editable and an existing destination is rejected.

This implementation uses RingoX's own templates and code. Future build experiments should compare a small edit under the current Swift driver and SwiftPM with equal outputs. That gives an RF² build-graph experiment a meaningful baseline. For BASTION and WhatIF, the next fixture should interrupt after artifact promotion and race two resume calls, with a single committed receipt and zero compile invocations as the pass criteria.

## Scaffold timing

Measured on the local Apple Silicon Mac with Node 22. Each sample starts two fresh CLI processes, previews the plan, then creates a project in an empty temporary directory. Twenty samples per target.

| Target | Median plan + create | p95 plan + create |
| --- | --- | --- |
| macOS | 192 ms | 203 ms |
| iOS | 183 ms | 189 ms |

The measurement ends when the generated source files exist. SDK setup, compilation, signing, and launching are separate operations. The test suite verifies generated file hashes against the plan and rejects updates to an existing project. An MCP-to-CLI smoke test also observed one successful writer and one refusal when two CLI processes targeted the same directory.
