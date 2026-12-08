/** Local JavaScript API. Same tools and validation as the stdio MCP server. */
import {dispatch} from './mcp-server.mjs';
export async function listTools() {
  const result = await dispatch({jsonrpc:'2.0', method:'tools/list'});
  return structuredClone(result.tools);
}
export async function callTool(name, args = {}, options = {}) {
  const result = await dispatch({jsonrpc:'2.0', method:'tools/call', params:{name, arguments:args}}, options);
  if (result.isError) throw new Error(result.content.map(part => part.text ?? '').join('\n'));
  return JSON.parse(result.content[0].text);
}
