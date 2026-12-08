import fs from 'node:fs';
import path from 'node:path';

// Original shared native kit; each generated project owns a readable copy.
export const nativeFiles = ['App.swift','Models.swift','Store.swift','DesignSystem.swift','Editor.swift','Detail.swift'];
export const nativeSource = fs.readFileSync(new URL('../templates/native/App.swift', import.meta.url),'utf8');

export function createStarter(args) {
  if(typeof args.directory!=='string'||!path.isAbsolute(args.directory)||/[\x00-\x1f]/.test(args.directory)) throw Error('directory must be an absolute path');
  if(typeof args.name!=='string'||!/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(args.name)) throw Error('name must be a Swift-safe identifier');
  if(typeof args.bundleID!=='string'||!(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(args.bundleID))) throw Error('Invalid bundleID');
  if(!['macos','ios'].includes(args.platform)) throw Error('platform must be macos or ios');
  const parent=fs.realpathSync(path.dirname(args.directory));
  if(parent.includes('/.chatgpt-projects/')&&parent.split(path.sep).includes('sources')) throw Error('Synced project sources are read-only');
  const directory=path.join(parent,path.basename(args.directory));
  fs.mkdirSync(directory,{mode:0o700}); // Exclusive: existing project is never overwritten.
  const config={version:1,name:args.name,bundleID:args.bundleID,platform:args.platform,
    engine:args.platform==='macos'?'macos-swift':'xtool-ios'};
  fs.mkdirSync(path.join(directory,'Sources',args.name),{recursive:true});
  for (const file of nativeFiles) fs.writeFileSync(path.join(directory,'Sources',args.name,file),fs.readFileSync(new URL('../templates/native/'+file,import.meta.url)),{flag:'wx'});
  fs.writeFileSync(path.join(directory,'NATIVE-KIT.md'),fs.readFileSync(new URL('../docs/NATIVE-KIT.md',import.meta.url)),{flag:'wx'});
  fs.writeFileSync(path.join(directory,'blueprint.json'),JSON.stringify(config,null,2)+'\n',{flag:'wx'});
  const product=args.platform==='ios'?'library':'executable',target=args.platform==='ios'?'target':'executableTarget';
  fs.writeFileSync(path.join(directory,'Package.swift'),`// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "${args.name}", platforms: [.macOS(.v15), .iOS(.v17)], products: [.${product}(name: "${args.name}", targets: ["${args.name}"])], targets: [.${target}(name: "${args.name}")])\n`,{flag:'wx'});
  if(args.platform==='ios') fs.writeFileSync(path.join(directory,'xtool.yml'),`version: 1\nbundleID: ${args.bundleID}\nskipLSP: true\n`,{flag:'wx'});
  fs.writeFileSync(path.join(directory,'.gitignore'),'.build/\n.apple-blueprint/\nxtool/\n',{flag:'wx'});
  fs.writeFileSync(path.join(directory,'DESIGN-ACCEPTANCE.md'),'# Native acceptance checks\n\n- [ ] Light and dark appearance\n- [ ] Large text without clipping\n- [ ] Keyboard navigation and visible focus\n- [ ] VoiceOver labels and reading order\n- [ ] Reduce Motion respected\n- [ ] Narrow and wide layouts\n- [ ] Ready, loading, empty and retry states\n\nGenerated source is not a visual or device pass. The controls are a local demonstration, not a connected build dashboard.\n',{flag:'wx'});
  return {status:'created',directory,config,compiled:false,visualAcceptance:'not-tested'};
}
