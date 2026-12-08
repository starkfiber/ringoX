# Choose the right layer

| Tool | Primary role | RingoX relationship |
| --- | --- | --- |
| [xtool](https://github.com/xtool-org/xtool) | Swift/iOS build and device tooling | Optional build/device engine; RingoX adds explicit planning, MCP and preservation checks. |
| [XcodeGen](https://github.com/yonaskolb/XcodeGen) | Generate Xcode projects from specifications | Complementary; RingoX does not replace its project generator. |
| [fastlane](https://docs.fastlane.tools/) | Automate signing, tests and delivery | Broader mature release automation; RingoX focuses on local agent operations and guarded disposable outputs. |
| [Tuist cache](https://docs.tuist.dev/en/guides/features/cache) | Reuse build modules | Compilation reuse is different from CachePlus disposable storage admission; no equivalent remote cache is claimed. |

There is no controlled cross-tool compile benchmark in this beta. In-process routing or hashing numbers do not prove compilation faster than xtool, Xcode or another language runtime. RingoX uses Node for orchestration, Swift/Xcode/xtool for native compilation, and C for the selected USB adapter; it is not an RF²-native toolchain.
