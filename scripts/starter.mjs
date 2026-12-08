import fs from 'node:fs';
import path from 'node:path';

// Original template. Uses public SwiftUI controls, semantic text and system materials.
export const nativeSource = `import SwiftUI

@main
struct BlueprintApp: App {
    var body: some Scene {
        WindowGroup { WorkspaceView() }
        #if os(macOS)
        Settings { Form { Text("This starter stores no personal data and makes no network requests.") }.padding() }
        #endif
    }
}

private enum WorkspaceState { case ready, loading, empty, failed }

struct WorkspaceView: View {
    @Environment(\\.accessibilityReduceMotion) private var reduceMotion
    @State private var selected: String? = "Overview"
    @State private var search = ""
    @State private var state = WorkspaceState.ready
    @State private var appearance = "System"
    private let items = ["Design", "Build", "Verify"]

    var body: some View {
        NavigationSplitView {
            List(selection: $selected) {
                Label("Overview", systemImage: "square.grid.2x2").tag("Overview")
                Label("Activity", systemImage: "waveform.path").tag("Activity")
                Label("Library", systemImage: "folder").tag("Library")
            }
            .navigationTitle("Workspace")
            .accessibilityIdentifier("workspace.sidebar")
        } detail: {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(selected ?? "Overview").font(.largeTitle.bold())
                        Text("A clear place for your next idea.").font(.title3).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    statusPanel
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 180), spacing: 16)], spacing: 16) {
                        ForEach(items.filter { search.isEmpty || $0.localizedCaseInsensitiveContains(search) }, id: \\.self) { item in
                            VStack(alignment: .leading, spacing: 12) {
                                Image(systemName: symbol(item)).font(.title2).foregroundStyle(.tint).accessibilityHidden(true)
                                Text(item).font(.headline)
                                Text(detail(item)).font(.body).foregroundStyle(.secondary)
                            }
                            .frame(maxWidth: .infinity, minHeight: 112, alignment: .topLeading)
                            .padding(20)
                            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 16))
                            .accessibilityElement(children: .combine)
                        }
                    }
                    Text("Demo controls change the preview state. They do not run a build or contact a server.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .padding(24).frame(maxWidth: 960)
                .frame(maxWidth: .infinity)
            }
            .navigationTitle(selected ?? "Overview")
            .searchable(text: $search, prompt: "Find a workflow")
            .toolbar {
                Menu {
                    Button("System") { appearance = "System" }
                    Button("Light") { appearance = "Light" }
                    Button("Dark") { appearance = "Dark" }
                } label: { Label("Appearance", systemImage: "circle.lefthalf.filled") }
                .accessibilityIdentifier("workspace.appearance")
                .accessibilityLabel("Appearance")
                Menu {
                    Button("Ready") { update(.ready) }
                    Button("Loading") { update(.loading) }
                    Button("Empty") { update(.empty) }
                    Button("Error") { update(.failed) }
                } label: { Label("Preview state", systemImage: "slider.horizontal.3") }
                .accessibilityIdentifier("workspace.preview-state")
                .accessibilityLabel("Preview state")
            }
        }
        .tint(.indigo)
        .preferredColorScheme(appearance == "Light" ? .light : appearance == "Dark" ? .dark : nil)
        #if os(macOS)
        .frame(minWidth: 640, minHeight: 480)
        #endif
    }

    @ViewBuilder private var statusPanel: some View {
        VStack(alignment: .leading, spacing: 12) {
            switch state {
            case .ready:
                Label("Ready for your idea", systemImage: "sparkles").font(.headline)
                Text("Choose a workflow and shape it into your own application.")
            case .loading:
                ProgressView("Preparing your workspace…")
                Button("Cancel") { update(.ready) }
            case .empty:
                Label("Nothing here yet", systemImage: "tray").font(.headline)
                Text("Add your first item to get started.")
                Button("Show demo content") { update(.ready) }.buttonStyle(.borderedProminent)
            case .failed:
                Label("The demo could not finish", systemImage: "exclamationmark.triangle").font(.headline)
                Text("Your work is unchanged. You can try again.")
                Button("Try again") { update(.ready) }.buttonStyle(.borderedProminent)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading).padding(20)
        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
        .accessibilityIdentifier("workspace.status")
    }
    private func update(_ next: WorkspaceState) {
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.18)) { state = next }
    }
    private func symbol(_ item: String) -> String { item == "Design" ? "paintbrush.pointed" : item == "Build" ? "hammer" : "checkmark.shield" }
    private func detail(_ item: String) -> String {
        item == "Design" ? "Native controls, readable type and room to breathe." : item == "Build" ? "Local tools and bounded disposable output." : "Check what people actually see and use."
    }
}
`;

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
  fs.writeFileSync(path.join(directory,'Sources',args.name,'App.swift'),nativeSource,{flag:'wx'});
  fs.writeFileSync(path.join(directory,'blueprint.json'),JSON.stringify(config,null,2)+'\n',{flag:'wx'});
  const product=args.platform==='ios'?'library':'executable',target=args.platform==='ios'?'target':'executableTarget';
  fs.writeFileSync(path.join(directory,'Package.swift'),`// swift-tools-version: 6.0\nimport PackageDescription\nlet package = Package(name: "${args.name}", platforms: [.macOS(.v15), .iOS(.v16)], products: [.${product}(name: "${args.name}", targets: ["${args.name}"])], targets: [.${target}(name: "${args.name}")])\n`,{flag:'wx'});
  if(args.platform==='ios') fs.writeFileSync(path.join(directory,'xtool.yml'),`version: 1\nbundleID: ${args.bundleID}\nskipLSP: true\n`,{flag:'wx'});
  fs.writeFileSync(path.join(directory,'.gitignore'),'.build/\n.apple-blueprint/\nxtool/\n',{flag:'wx'});
  fs.writeFileSync(path.join(directory,'DESIGN-ACCEPTANCE.md'),'# Native acceptance checks\n\n- [ ] Light and dark appearance\n- [ ] Large text without clipping\n- [ ] Keyboard navigation and visible focus\n- [ ] VoiceOver labels and reading order\n- [ ] Reduce Motion respected\n- [ ] Narrow and wide layouts\n- [ ] Ready, loading, empty and retry states\n\nGenerated source is not a visual or device pass. The controls are a local demonstration, not a connected build dashboard.\n',{flag:'wx'});
  return {status:'created',directory,config,compiled:false,visualAcceptance:'not-tested'};
}
