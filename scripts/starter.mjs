import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Original shared native kit; each generated project owns a readable copy.
export const nativeFiles = ['App.swift','Models.swift','Store.swift','DesignSystem.swift','Editor.swift','Detail.swift'];
export const nativeSource = fs.readFileSync(new URL('../templates/native/App.swift', import.meta.url),'utf8');

export function createStarter(args) {
  if(typeof args.directory!=='string'||!path.isAbsolute(args.directory)||/[\x00-\x1f]/.test(args.directory)) throw Error('directory must be an absolute path');
  if(typeof args.name!=='string'||!/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(args.name)) throw Error('name must be a Swift-safe identifier');
  if(args.name.toLowerCase()==='fieldnotesrf2') throw Error('The name FieldnotesRF2 is reserved for the generated module');
  if(typeof args.bundleID!=='string'||!(/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(args.bundleID))) throw Error('Invalid bundleID');
  if(!['macos','ios'].includes(args.platform)) throw Error('platform must be macos or ios');
  const parent=fs.realpathSync(path.dirname(args.directory));
  if(parent.includes('/.chatgpt-projects/')&&parent.split(path.sep).includes('sources')) throw Error('Synced project sources are read-only');
  const directory=path.join(parent,path.basename(args.directory));
  const config={version:1,name:args.name,bundleID:args.bundleID,platform:args.platform,
    engine:args.platform==='macos'?'macos-swift':'xtool-ios',
    ...(args.platform==='macos'?{macBuildDriver:'swiftpm'}:{})};
  const product=args.platform==='ios'?'library':'executable',target=args.platform==='ios'?'target':'executableTarget';
  const packageSource = `// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "${args.name}", platforms: [.macOS(.v15), .iOS(.v16)], products: [.${product}(name: "${args.name}", targets: ["${args.name}"])], targets: [.${target}(name: "${args.name}", dependencies: ["FieldnotesRF2"]), .target(name: "FieldnotesRF2")])\n`;
  const files = new Map([
    ...nativeFiles.map(file => [
      `Sources/${args.name}/${file}`,
      fs.readFileSync(new URL('../templates/native/'+file, import.meta.url)),
    ]),
    ['NATIVE-KIT.md', fs.readFileSync(new URL('../docs/NATIVE-KIT.md', import.meta.url))],
    ['blueprint.json', JSON.stringify(config, null, 2)+'\n'],
    ['Package.swift', packageSource],
    ['.gitignore', '.build/\n.apple-blueprint/\nxtool/\n'],
    ['DESIGN-ACCEPTANCE.md', '# Native acceptance checks\n\n- [ ] Light and dark appearance\n- [ ] Large text and narrow layouts\n- [ ] Keyboard focus and VoiceOver labels\n- [ ] Reduce Motion\n- [ ] Save and relaunch\n- [ ] Search, favorites and empty results\n- [ ] Cancel an edit and confirm deletion on sample data\n'],
  ]);
  for (const file of ['tag-membership.c','include/FieldnotesRF2.h','include/module.modulemap','LICENSE']) {
    const output = file === 'LICENSE' ? 'RF2-LICENSE' : 'Sources/FieldnotesRF2/'+file;
    files.set(output, fs.readFileSync(new URL('../templates/rf2/'+file, import.meta.url)));
  }
  if (args.platform==='ios') files.set('xtool.yml', `version: 1\nbundleID: ${args.bundleID}\nskipLSP: true\n`);
  const inventory = [...files].map(([file, content]) => ({
    path: file,
    bytes: Buffer.byteLength(content),
    sha256: createHash('sha256').update(content).digest('hex'),
  }));
  const plan = {directory, config, files: inventory};
  const planSHA256 = createHash('sha256').update(JSON.stringify(plan)).digest('hex');

  try {
    fs.lstatSync(directory);
    throw Error('Destination already exists; choose a new directory');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (args.dryRun) return {status:'planned', ...plan, planSHA256};
  if (args.expectedPlanSHA256 && args.expectedPlanSHA256.toLowerCase() !== planSHA256)
    throw Error('Scaffold plan changed; generate and review a fresh plan');

  // Exclusive creation also fences another caller arriving after the existence check.
  fs.mkdirSync(directory, {mode:0o700});
  try {
    for (const [file, content] of files) {
      const destination = path.join(directory,file);
      fs.mkdirSync(path.dirname(destination), {recursive:true});
      fs.writeFileSync(destination, content, {flag:'wx'});
    }
  } catch (error) {
    throw Error(`Scaffold incomplete at ${directory}: ${error.message}. Review the partial output before retrying.`);
  }
  return {status:'created', directory, config, planSHA256, fileCount:inventory.length, compiled:false, visualAcceptance:'not-tested'};
}
