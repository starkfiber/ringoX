import fs from 'node:fs';
const pages={kit:'NATIVE-KIT.md',hosts:'HOSTS.md',start:'GETTING-STARTED.md',ios:'IOS-WALKTHROUGH.md',integrations:'INTEGRATIONS.md'};
export const guideTool={name:'ringox_guide',description:'Read a bundled native UI kit, host setup or integration guide. Local read-only content; no network, build or device mutation.',inputSchema:{type:'object',properties:{topic:{type:'string',enum:Object.keys(pages)}},required:['topic'],additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false}};
export function readGuide({topic}){
 if(!Object.hasOwn(pages,topic))throw Error('Unknown guide topic');
 const file=pages[topic],markdown=fs.readFileSync(new URL('../docs/'+file,import.meta.url),'utf8');
 return {...(topic==='kit'?{kit:JSON.parse(fs.readFileSync(new URL('../docs/native-kit.json',import.meta.url),'utf8'))}:{}),topic,file:'docs/'+file,markdown,source:'bundled',network:false,mutation:'none'};
}
