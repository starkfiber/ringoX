#!/usr/bin/env node
import {callTool,listTools} from './client.mjs';
import {VERSION} from './execution.mjs';
const controller=new AbortController();
process.once('SIGINT',()=>controller.abort());process.once('SIGTERM',()=>controller.abort());
const commands={'release-plan':'ringox_release_plan','release-stage':'ringox_release_stage','release-deliver':'ringox_release_deliver','release-status':'ringox_release_status','release-staple':'ringox_release_staple','rf2-tags':'ringox_rf2_tag_check',guide:'ringox_guide',route:'apple_route',inspect:'apple_inspect_project',hash:'apple_sha256',snapshot:'ringox_container_snapshot','signing-preflight':'apple_signing_preflight','renewal-plan':'ringox_renewal_plan',protect:'ringox_protected_check','restore-plan':'ringox_restore_plan',entitlements:'ringox_entitlements_diff',lease:'ringox_device_lease',receipts:'ringox_receipt_audit',toolchain:'ringox_toolchain',bench:'ringox_benchmark',export:'ringox_release_export','recover-build':'apple_recover_build',doctor:'apple_doctor',create:'apple_create_app',plan:'apple_build_plan',build:'apple_build',devices:'apple_devices','review-design':'apple_design_review','verify-app':'apple_verify_app',install:'apple_install',launch:'apple_launch'};
try {
  const [command,...rest]=process.argv.slice(2);
  if(command==='workbench'){if(rest.length)throw Error('workbench takes no command arguments; use APPLE_BLUEPRINT_PORT for an alternate loopback port');await import('./dashboard.mjs');}
  else if(command==='tools') console.log(JSON.stringify(await listTools(),null,2));
  else if(command==='--version') console.log(VERSION);
  else if(command==='--help'||!command) console.log(`ringoX — native app workflows for people and agents

START    doctor · toolchain · create · plan · build · launch
REVIEW   guide · route · inspect · review-design · hash · verify-app
DEVICE   devices · signing-preflight · snapshot · renewal-plan · protect · install
EVIDENCE recover-build · receipts · restore-plan · entitlements
RELEASE  release-plan · release-stage · release-deliver · release-status · release-staple
TOOLS    rf2-tags · lease · bench · export · tools · workbench

Use one JSON object or --key value pairs; booleans require true/false.
Example: sh bin/ringox route --task "SwiftUI navigation"
Example: sh bin/ringox bench --operation route --samples 5
Run tools for full parameter schemas. See docs/GETTING-STARTED.md.
Device changes require explicit identity and confirmation.`);
  else {
    if(!commands[command]) throw Error('Unknown command; use --help');
    let args={};
    if(rest.length===1&&rest[0].startsWith('{')) args=JSON.parse(rest[0]);
    else {for(let i=0;i<rest.length;i+=2){if(!/^--[a-zA-Z]+$/.test(rest[i])||rest[i+1]===undefined)throw Error('Expected --key value');const key=rest[i].slice(2);if(Object.hasOwn(args,key))throw Error('Duplicate argument');args[key]=['true','false'].includes(rest[i+1])?rest[i+1]==='true':['samples','expectedCount'].includes(key)&&/^\d+$/.test(rest[i+1])?Number(rest[i+1]):rest[i+1];}}
    const result=await callTool(commands[command],args,{signal:controller.signal});
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
    if(['failed','blocked','cancelled'].includes(result.status))process.exitCode=2;
  }
} catch(error){process.stderr.write(JSON.stringify({status:'error',message:error.message})+'\n');process.exitCode=1;}
