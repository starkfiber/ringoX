// Read-only example. Run from this checkout with Node 22+.
import { callTool, listTools } from '../scripts/client.mjs';
const tools = await listTools();
const route = await callTool('apple_route', {task:'SwiftUI navigation and persistence'});
console.log(JSON.stringify({availableTools:tools.length, route}, null, 2));
if (process.argv[2]) {
  console.log(JSON.stringify(await callTool('apple_inspect_project', {directory:process.argv[2]}), null, 2));
}
