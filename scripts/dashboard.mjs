import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {doctor,VERSION} from './execution.mjs';
const html=fs.readFileSync(fileURLToPath(new URL('../workbench/index.html',import.meta.url)));
const checklist=fileURLToPath(new URL('../docs/MVP-CHECKLIST.json',import.meta.url));
let port=Number(process.env.APPLE_BLUEPRINT_PORT??8876);
if(!Number.isInteger(port)||(port!==0&&port<1024)||port>65535)throw Error('Invalid local port');
let snapshot=null;let at=0;
function lastNativeBuild(){
  const project=process.env.APPLE_BLUEPRINT_PROJECT??fileURLToPath(new URL('../examples/NativeWorkspace',import.meta.url));
  const runs=path.join(project,'.apple-blueprint/runs');
  try{const files=fs.readdirSync(runs).map(name=>path.join(runs,name,'receipt.json')).filter(file=>fs.existsSync(file)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);
    if(!files.length)return null;const r=JSON.parse(fs.readFileSync(files[0],'utf8'));
    return {status:r.status,finishedAt:r.finishedAt,recovered:r.recovered===true,elapsedMs:Number.isFinite(Date.parse(r.finishedAt)-Date.parse(r.startedAt))?Date.parse(r.finishedAt)-Date.parse(r.startedAt):null,allocatedMiB:(r.worker?.cacheUsage?.allocatedKiB??0)/1024,retainedMiB:(r.worker?.retainedContent?.bytes??0)/1024**2};
  }catch{return null;}
}
const server=http.createServer((request,response)=>{
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'"};
  if(request.headers.host!==`127.0.0.1:${port}`||request.headers.origin&&request.headers.origin!==`http://127.0.0.1:${port}`){response.writeHead(403,headers);return response.end('Forbidden');}
  if(request.method!=='GET'){response.writeHead(405,{...headers,Allow:'GET'});return response.end('Read-only');}
  if(request.url==='/'){response.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8'});return response.end(html);}
  if(request.url==='/api/status'){
    try {
      if(!snapshot||Date.now()-at>15000){snapshot={version:VERSION,observedAt:new Date().toISOString(),doctor:doctor(),nativeBuild:lastNativeBuild(),checklist:JSON.parse(fs.readFileSync(checklist,'utf8'))};at=Date.now();}
      response.writeHead(200,{...headers,'Content-Type':'application/json'});return response.end(JSON.stringify(snapshot));
    }catch{response.writeHead(503,{...headers,'Content-Type':'application/json'});return response.end(JSON.stringify({status:'unavailable'}));}
  }
  response.writeHead(404,headers);response.end('Not found');
});
server.listen(port,'127.0.0.1',()=>{port=server.address().port;console.log(`ringoX workbench: http://127.0.0.1:${port}/ (read-only)`);});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
