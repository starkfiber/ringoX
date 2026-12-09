import fs from 'node:fs';
const pages=[['start','Start here','GETTING-STARTED.md'],['kit','Native UI kit','NATIVE-KIT.md'],['ios','iPhone development','IOS-WALKTHROUGH.md'],['hosts','Linux & Windows','HOSTS.md'],['integrations','MCP & JavaScript','INTEGRATIONS.md'],['teams','Team workflows','TEAM-WORKFLOWS.md'],['release','Release pipeline','RELEASE.md'],['tools','Tool reference','TOOLS.md'],['qualification','Tested scope','QUALIFICATION.md']];
const content=pages.map(([id,title,file])=>({id,title,file,markdown:fs.readFileSync(new URL('../docs/'+file,import.meta.url),'utf8')}));
const text=JSON.stringify({pages:content},null,2)+'\n';
const file=new URL('../site/docs/content.json',import.meta.url);
if(process.argv.includes('--check')){if(fs.readFileSync(file,'utf8')!==text)throw Error('Regenerate documentation site')}
else fs.writeFileSync(file,text);
console.log(content.length+' documentation pages '+(process.argv.includes('--check')?'verified':'generated'));
