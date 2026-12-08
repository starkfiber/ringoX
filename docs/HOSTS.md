# Develop from Mac, Linux or Windows

**iOS development from Linux and Windows/WSL is possible through xtool.** RingoX supplies portable source generation, engineering guidance and structured local tools around that workflow. Do not confuse upstream capability with a RingoX build/device route already qualified on every host.

| Development host | Useful today | Build/run boundary |
| --- | --- | --- |
| macOS | RingoX CLI, MCP/API, both native starters, guarded builds and selected device checks | Installed Swift/Xcode or pinned xtool; configured cache; selected Mac/iPhone evidence |
| Linux | Node 22 CLI/API/MCP guidance, create/inspect/hash and editable SwiftPM iOS source | Follow xtool's Linux setup and run its documented build/device workflow directly; RingoX Linux build/install is not qualified |
| Windows through WSL | Same portable tools inside WSL with Node 22 | Follow xtool's WSL setup; USB must be accessible to WSL; no qualified RingoX Windows device route |
| Windows native | Edit source and read guides; portable Node operations may work | Shell launchers use POSIX sh; use WSL. No native Windows build/cache execution claim |

## Linux / WSL first session

1. Install Swift and xtool using their official instructions. Review the required Apple SDK setup and licensing. RingoX does not download an SDK, collect account credentials or agree to terms for you.
2. Install Node 22+ inside the selected environment. Keep source on that environment's normal development filesystem.
3. Clone RingoX and generate a new iOS project:

```sh
git clone https://github.com/starkfiber/ringoX.git
cd ringoX
node scripts/blueprint.mjs guide --topic hosts
node scripts/blueprint.mjs create '{"directory":"/absolute/Fieldnotes","name":"Fieldnotes","bundleID":"com.example.fieldnotes","platform":"ios"}'
```

4. In the generated project, follow the current xtool first-app tutorial and `xtool dev --help`. Run xtool's build and device flow directly on Linux/WSL. Do not describe this manual command as a guarded RingoX build; configure that tool's temporary outputs separately on approved storage.
5. Signing, provisioning, SDK compatibility and device connectivity still apply. A Windows USB device visible to Windows is not automatically visible to WSL.

The iOS source uses SwiftUI, so it targets an Apple SDK, not a Linux GUI. A Linux Swift compiler alone does not supply SwiftUI. Swift packages containing only portable model logic can be tested separately. Mac application execution and native visual acceptance require macOS; do not assume a Linux cross-compile proves Mac behavior.

## MCP from Linux / WSL

A compatible client can start the server without the shell wrapper:

```json
{"mcpServers":{"ringox":{"command":"node","args":["/absolute/path/ringoX/scripts/mcp-server.mjs","--stdio"]}}}
```

The server exposes tool schemas on any supported Node host. Individual operations retain their prerequisites: macOS-only signing/USB helpers do not become portable because the server started. `guide`, `route`, `inspect`, `hash` and source generation are the portable entry points. No remote build destination is configured automatically.

## Upstream references

- [xtool's own repository](https://github.com/xtool-org/xtool) documents Linux/WSL/macOS iOS development.
- [Official Linux/Windows setup](https://xtool.sh/documentation/xtool/installation-linux/).
- [Official first iOS app tutorial](https://xtool.sh/tutorials/xtool/first-app/).
- [Swift platform support](https://www.swift.org/platform-support/).

These are external setup instructions, not permission for an agent to install software, accept agreements or transmit credentials. The current release report identifies executed local evidence separately from these documented upstream paths.
