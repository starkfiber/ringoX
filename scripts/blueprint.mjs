#!/usr/bin/env node
import {dispatchV3} from './v3.mjs';
import {dispatchExecution,VERSION} from './execution.mjs';
const controller=new AbortController();
process.once('SIGINT',()=>controller.abort());process.once('SIGTERM',()=>controller.abort());
const commands={snapshot:'ringox_container_snapshot','renewal-plan':'ringox_renewal_plan',protect:'ringox_protected_check','restore-plan':'ringox_restore_plan',entitlements:'ringox_entitlements_diff',lease:'ringox_device_lease',receipts:'ringox_receipt_audit',toolchain:'ringox_toolchain',bench:'ringox_benchmark',export:'ringox_release_export','recover-build':'apple_recover_build',doctor:'apple_doctor',create:'apple_create_app',plan:'apple_build_plan',build:'apple_build',devices:'apple_devices','review-design':'apple_design_review','verify-app':'apple_verify_app',install:'apple_install',launch:'apple_launch'};
try {
  const [command,...rest]=process.argv.slice(2);
  if(command==='workbench'){if(rest.length)throw Error('workbench takes no command arguments; use APPLE_BLUEPRINT_PORT for an alternate loopback port');await import('./dashboard.mjs');}
  else if(command==='--version') console.log(VERSION);
  else if(command==='--help'||!command) console.log('ringoX\n\nV3: snapshot, renewal-plan, protect, restore-plan, entitlements, lease, receipts, toolchain, bench, export\nCommands: workbench, recover-build, doctor, create, plan, build, devices, review-design, verify-app, install, launch\nArguments: one JSON object, or --key value pairs. Boolean flags require true/false.\nExample: ringox plan --project /absolute/project\nNo install, account login or uninstall occurs implicitly.');
  else {
    if(!commands[command]) throw Error('Unknown command; use --help');
    let args={};
    if(rest.length===1&&rest[0].startsWith('{')) args=JSON.parse(rest[0]);
    else {for(let i=0;i<rest.length;i+=2){if(!/^--[a-zA-Z]+$/.test(rest[i])||rest[i+1]===undefined)throw Error('Expected --key value');const key=rest[i].slice(2);if(Object.hasOwn(args,key))throw Error('Duplicate argument');args[key]=['true','false'].includes(rest[i+1])?rest[i+1]==='true':rest[i+1];}}
    const result=commands[command].startsWith('ringox_')?await dispatchV3(commands[command],args,{signal:controller.signal}):await dispatchExecution(commands[command],args,{signal:controller.signal});
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
    if(['failed','blocked','cancelled'].includes(result.status))process.exitCode=2;
  }
} catch(error){process.stderr.write(JSON.stringify({status:'error',message:error.message})+'\n');process.exitCode=1;}
