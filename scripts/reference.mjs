import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {listTools} from './client.mjs';
const tools=await listTools();
const schemas=JSON.stringify({tools},null,2)+'\n';
const markdown='# Tool reference\n\nAll tools share input validation across CLI, MCP and the local JavaScript client. Call `sh bin/ringox tools` for schemas. Complex inputs use one JSON object. Mutating operations require a reviewed target; annotations do not replace authorization.\n\n'+tools.map(t=>`## ${t.name}\n\n${t.description}\n\n${t.annotations?.readOnlyHint?'Read-only operation.':'May create local output or change an explicitly selected target.'}\n\n| Parameter | Type | Required |\n| --- | --- | --- |\n`+Object.entries(t.inputSchema.properties).map(([k,v])=>`| ${k} | ${v.type}${v.enum?' ('+v.enum.join(', ')+')':''} | ${t.inputSchema.required.includes(k)?'yes':'no'} |`).join('\n')+'\n').join('\n');
for(const [name,text]of [['tools.json',schemas],['TOOLS.md',markdown]]){
 const file=fileURLToPath(new URL('../docs/'+name,import.meta.url));
 if(process.argv.includes('--check')){if(fs.readFileSync(file,'utf8')!==text)throw Error('Regenerate docs/'+name)}
 else fs.writeFileSync(file,text);
}
console.log(tools.length+'-tool reference '+(process.argv.includes('--check')?'verified':'generated'));
