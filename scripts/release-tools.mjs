import {releasePlan, releaseStage, releaseDeliver, releaseStatus, stapleRelease} from './release.mjs';

const string = {type:'string'};
const flag = {type:'boolean'};
const digest = {type:'string',pattern:'^[a-f0-9]{64}$'};
const project = {project:string};
const run = {...project,id:{type:'string',pattern:'^[a-z0-9][a-z0-9-]{0,63}$'}};
const approval = {...run,planSHA256:digest};
const plan = {...project,archive:string,channel:{type:'string',enum:['app-store-connect','mac-notary']},
  signedApp:string,expectedTeamID:string,symbols:string,expectedEntitlementsSHA256:digest,requirePrivacyManifest:flag};
const planRequired = ['project','archive','channel'];
const actions = {
  ringox_release_plan: [releasePlan, 'Check an exported Apple archive, signing evidence, Git revision and delivery prerequisites locally.', plan, planRequired, true],
  ringox_release_stage: [releaseStage, 'Promote the archive into private durable release storage using the reviewed plan SHA-256.', {...plan,...approval}, [...planRequired,'id','planSHA256'], false],
  ringox_release_deliver: [releaseDeliver, 'Explicitly submit the staged Apple archive or reconcile an interrupted delivery using its exact plan SHA-256. Performs Apple network calls.', {...approval,rf2:flag}, Object.keys(approval), false],
  ringox_release_status: [releaseStatus, 'Verify the retained release bytes and return a redacted local delivery receipt or pending state.', run, Object.keys(run), true],
  ringox_release_staple: [stapleRelease, 'Staple and validate a notarization ticket on a new copy of the matched signed Mac app.', {...approval,signedApp:string,expectedTeamID:string}, [...Object.keys(approval),'signedApp','expectedTeamID'], false],
};
export const releaseTools = Object.entries(actions).map(([name,[,description,properties,required,readOnlyHint]]) => ({
  name,description,inputSchema:{type:'object',properties,required,additionalProperties:false},
  annotations:{readOnlyHint,destructiveHint:false,openWorldHint:name==='ringox_release_deliver'||name==='ringox_release_staple'},
}));
export function releaseTool(name,args) {
  return actions[name]?.[0](args);
}
