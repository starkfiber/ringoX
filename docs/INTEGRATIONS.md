# Put ringoX in your workflow

All integrations use the same 25 tool definitions. A skill provides workflow instructions; an MCP server exposes executable operations. Neither automatically gives an agent permission to change your device or upload your files.

## Codex

```sh
codex plugin marketplace add starkfiber/ringoX
codex plugin add ringox@ringox
```

For local development, replace the marketplace source with the absolute checkout path. Reload the client/plugin connection after installation. The plugin includes the ringoX skill, six bundled guides and the local stdio server.

A first request:

> Use ringoX to inspect my installed tools and create a new native SwiftUI starter. Review the build plan before compiling. Keep keys and source outside the disposable cache. Show the receipt and the actual app.

A design iteration:

> Review this app’s navigation and empty/loading/error states using the ringoX design guide. Implement one focused improvement, build it, and distinguish source checks from real UI checks.

An existing-app update:

> Inspect this project without changing it first. Show the exact target, team and bundle identity. Plan a same-identity update and identify what data must be preserved before any device change.

## Compatible stdio MCP clients

Run the server yourself to confirm that the launcher starts:

```sh
sh scripts/launch-mcp.sh
```

It waits for JSON-RPC on stdin; this is not a web server. Normal tool output is protocol JSON on stdout. Configure a compatible local MCP client with your actual absolute checkout path:

```json
{
  "mcpServers": {
    "ringox": {
      "command": "/bin/sh",
      "args": ["/absolute/path/ringoX/scripts/launch-mcp.sh"]
    }
  }
}
```

This command/arguments form is suitable for clients that accept local stdio server definitions. Follow the client’s current setup instructions: [official MCP local-server guide](https://modelcontextprotocol.io/docs/develop/connect-local-servers), [Claude Desktop local-server guide](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop). Client-specific UI acceptance is separate from the tested server transport.

After connecting, inspect `tools/list`. It should expose 23 unique tool names. Start with a read-only route or project inspection. Every tool has a description, input schema and read-only/mutation annotation; review those before enabling an unattended workflow.

## JavaScript API

Use Node 22+ from a local checkout. No API key is required for these local function calls:

```js
import { callTool, listTools } from './scripts/client.mjs';

const tools = await listTools();
console.log(tools.map(tool => tool.name));

const result = await callTool('apple_route', {
  task: 'SwiftUI navigation and persistence'
});
console.log(result.references);
```

A selected project inspection:

```js
const inspection = await callTool('apple_inspect_project', {
  directory: '/absolute/ReviewedApp'
});
```

A build uses the same project, cache and toolchain checks as the CLI:

```js
const plan = await callTool('apple_build_plan', {
  project: '/absolute/ReviewedApp', retainArtifact: true
});
if (!plan.ready) throw new Error(plan.gates.join('; '));
const build = await callTool('apple_build', {
  project: '/absolute/ReviewedApp', retainArtifact: true
});
if (build.status !== 'built') throw new Error('Build did not complete');
```

Inspect structured operation status as well as transport success. The client throws on invalid inputs/tool errors; an operation can still validly return `blocked`, `failed` or `cancelled`. Pass `{ signal: abortController.signal }` as the third argument for supported cooperative cancellation. A device installation is bounded and must be reconciled if completion is uncertain; do not treat abort as rollback.

The package exports `./client` for consumers that install this checkout as a local package. No npm-registry publication is implied.

## CLI for scripts

```sh
sh bin/ringox tools
sh bin/ringox route --task "SwiftUI native navigation"
sh bin/ringox inspect --directory /absolute/ReviewedApp
sh bin/ringox hash --file LICENSE
sh bin/ringox bench --operation route --samples 5
```

Use one JSON object for arrays/complex inputs. Boolean flags require `true` or `false`; sample counts accept integers. Successful results are JSON. Errors use a nonzero exit status; inspect the structured status before chaining a device operation.

See [TOOLS.md](TOOLS.md) and [tools.json](tools.json) for exact schemas. RingoX does not expose an arbitrary shell-command function, hosted HTTP write API, chat-memory store or remote build farm.
