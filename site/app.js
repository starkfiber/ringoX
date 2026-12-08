const routes={
mac:{tag:'macOS · included starter',title:'Your idea gets a real app window.',description:'With your Swift toolchain and cache volume ready, create a new project, review the build plan and compile the starter. Then launch the retained app and make it your own.',steps:[['Check your environment','Run doctor and configure an existing mounted cache volume.'],['Create and build','Use a new absolute project path; review plan before build.'],['Open and refine','Use the retained artifact path returned in the receipt.']],label:'TERMINAL / macOS starter',code:`git clone https://github.com/starkfiber/ringoX.git
cd ringoX
sh bin/ringox doctor

sh bin/ringox create '{"directory":"/absolute/Demo","name":"Demo","bundleID":"com.example.demo","platform":"macos"}'
sh bin/ringox plan --project /absolute/Demo
sh bin/ringox build --project /absolute/Demo --retainArtifact true`,hint:'Requires installed Swift/Xcode tools and a configured mounted cache volume. Use the retainedArtifact path from the build result to launch.',doc:'GETTING-STARTED.md'},
ios:{tag:'iOS · your selected toolchain',title:'Build toward a real iPhone app.',description:'Create a SwiftUI/SwiftPM project for the xtool backend, or use an existing Xcode app. Review SDK, tool pin and signing requirements before a physical-device operation.',steps:[['Prepare the backend','Install and review xtool separately; pin its executable digest.'],['Create the project','The iOS starter includes a SwiftPM library product and xtool configuration.'],['Review before device use','Build, check exact bundle/team and profile, then explicitly install.']],label:'TERMINAL / iOS starter',code:`sh bin/ringox create '{"directory":"/absolute/PhoneApp","name":"PhoneApp","bundleID":"com.example.phoneapp","platform":"ios"}'

# Review blueprint.json and add the installed xtool pin.
sh bin/ringox plan --project /absolute/PhoneApp

# Build only after the plan reports ready.
sh bin/ringox build --project /absolute/PhoneApp --retainArtifact true`,hint:'Physical installation still needs an authorized Apple signing identity and an unexpired matching profile. See the guide for exact install inputs.',doc:'IOS-WALKTHROUGH.md'},
existing:{tag:'Existing app · explicit configuration',title:'Keep the app you already built.',description:'Start with your current architecture. Inspect the project, choose its target and scheme, and describe the build in blueprint.json rather than generating over your source.',steps:[['Inspect first','Find targets, dependencies, capabilities and script phases.'],['Describe the build','Record engine, project file, scheme and intended platform.'],['Use the same tool path','Review the plan, build in cache and inspect the actual artifact.']],label:'TERMINAL / existing project',code:`sh bin/ringox inspect --directory /absolute/ExistingApp
sh bin/ringox route --task "SwiftUI navigation and persistence"

# Add a reviewed blueprint.json (example in the guide).
sh bin/ringox plan --project /absolute/ExistingApp
sh bin/ringox review-design --project /absolute/ExistingApp`,hint:'Project scripts and dependencies execute with your user privileges. Inspection is a review aid; it is not a sandbox or a visual acceptance test.',doc:'IOS-WALKTHROUGH.md'}
};
const integrations={codex:{title:'Install the skill. Give it a goal.',description:'Connect the plugin, reload your agent’s tools, then ask for a native app. The skill routes design, engineering and verification; tool calls do the explicit local work.',label:'CODEX / PLUGIN',code:`codex plugin marketplace add starkfiber/ringoX
codex plugin add ringox@ringox

# Then ask your agent:
"Use ringoX to create a native macOS reading-list app.
Inspect my tools first. Use a new project folder,
keep source outside the cache, and show the build result."`,hint:'The plugin includes one ringoX skill with six engineering guides and 25 MCP tools. Reload the client after setup.'},mcp:{title:'Structured tools for your AI client.',description:'Connect the local stdio server to a compatible client. Your agent receives named tools, descriptions and input schemas; installations still require explicit identity and confirmation.',label:'MCP / LOCAL SERVER CONFIGURATION',code:`{
  "mcpServers": {
    "ringox": {
      "command": "/bin/sh",
      "args": ["/absolute/path/ringoX/scripts/launch-mcp.sh"]
    }
  }
}`,hint:'Use your actual checkout path. This is a stdio server, not a hosted HTTP endpoint. Client-specific setup is linked in the integration guide.'},js:{title:'Compose the workflow in your own code.',description:'Import the local client for scripts and automation. It calls the same validated tool dispatcher as MCP; no model account is required to use this API.',label:'JAVASCRIPT / LOCAL API',code:`import { callTool, listTools } from './scripts/client.mjs';

const tools = await listTools();
const route = await callTool('apple_route', {
  task: 'SwiftUI navigation and persistence'
});
console.log(tools.length, route);`,hint:'Use Node 22+. Mutating tools keep their explicit confirmation and identity requirements. No arbitrary shell-command API is exposed.'}};
function setText(id,text){document.getElementById(id).textContent=text}
function activate(group,attribute,key){const buttons=[...group.querySelectorAll('button[role="tab"]')];buttons.forEach(b=>{const selected=b.dataset[attribute]===key;b.setAttribute('aria-selected',selected);b.tabIndex=selected?0:-1})}
function renderRoute(key){const r=routes[key];activate(document.querySelector('[aria-label="Choose a walkthrough"]'),'route',key);for(const field of ['tag','title','description','hint'])setText('route-'+field,r[field]);setText('route-code-label',r.label);setText('route-code',r.code);document.getElementById('route-panel').setAttribute('aria-labelledby','route-'+key);document.getElementById('route-doc').href='docs/?page='+({ 'GETTING-STARTED.md':'start','IOS-WALKTHROUGH.md':'ios' }[r.doc]||'start');const ol=document.getElementById('route-steps');ol.replaceChildren();for(const [title,text]of r.steps){const li=document.createElement('li'),strong=document.createElement('strong');strong.textContent=title;li.append(strong,document.createTextNode(text));ol.append(li)}}
function renderIntegration(key){const r=integrations[key];activate(document.querySelector('[aria-label="Choose an integration"]'),'integration',key);for(const field of ['title','description','hint','label'])setText('integration-'+field,r[field]);setText('integration-code',r.code);document.getElementById('integration-panel').setAttribute('aria-labelledby','integration-'+key)}
for(const [attribute,render]of [['route',renderRoute],['integration',renderIntegration]]){document.querySelectorAll('[data-'+attribute+']').forEach(b=>b.addEventListener('click',()=>render(b.dataset[attribute])));const group=document.querySelector('[data-'+attribute+']').parentElement;group.addEventListener('keydown',event=>{const tabs=[...group.querySelectorAll('button[role="tab"]')],current=tabs.indexOf(document.activeElement);if(current<0)return;let index;if(event.key==='ArrowRight')index=(current+1)%tabs.length;else if(event.key==='ArrowLeft')index=(current+tabs.length-1)%tabs.length;else if(event.key==='Home')index=0;else if(event.key==='End')index=tabs.length-1;else return;event.preventDefault();tabs[index].focus();render(tabs[index].dataset[attribute])})}
document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{const code=document.getElementById(button.dataset.copy),label=button.textContent;try{await navigator.clipboard.writeText(code.textContent);button.textContent='Copied';setText('copy-status','Commands copied to clipboard.');setTimeout(()=>button.textContent=label,1800)}catch{const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);button.textContent='Select & copy';setText('copy-status','Text selected. Use your keyboard copy command.')}}));renderRoute('mac');renderIntegration('codex');

let kitFavorite=false;
function kitReady(){document.getElementById('kit-state').innerHTML='<h4>A quieter morning</h4><p>Make room for a small, useful idea.</p><div class="sample-line"><span>Personal · In progress</span><button id="kit-favorite" type="button" aria-pressed="'+kitFavorite+'">'+(kitFavorite?'★ Favorited':'☆ Favorite')+'</button></div>'}
document.querySelectorAll('[data-state]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));const state=button.dataset.state;if(state==='ready')kitReady();else document.getElementById('kit-state').innerHTML=state==='empty'?'<h4>A fresh page.</h4><p>Your next idea starts here.</p><button class="lab-retry" type="button">Show example</button>':'<h4>Let’s try that again.</h4><p>Previous work stays unchanged.</p><button class="lab-retry" type="button">Try again</button>'}));
document.getElementById('kit-sample').addEventListener('click',event=>{if(event.target.id==='kit-favorite'){kitFavorite=!kitFavorite;kitReady()}if(event.target.closest('.lab-retry'))document.querySelector('[data-state="ready"]').click()});
document.getElementById('kit-theme').addEventListener('click',event=>{const dark=document.getElementById('kit-sample').classList.toggle('dark-preview');event.target.setAttribute('aria-pressed',String(dark));event.target.textContent=dark?'Light preview':'Dark preview'});
