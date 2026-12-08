import SwiftUI

@main
struct BlueprintApp: App {
    @StateObject private var store = WorkspaceStore()
    @AppStorage("ringox.appearance") private var appearance = "System"
    var body: some Scene {
        #if os(macOS)
        WindowGroup { rootView }
            .defaultSize(width: 1040, height: 700)
            .windowToolbarStyle(.unified)
            .commands { SidebarCommands(); ToolbarCommands() }
        Settings { PreferencesView() }
        #else
        WindowGroup { rootView }
        #endif
    }
    private var rootView: some View {
        WorkspaceView().environmentObject(store).tint(Kit.accent)
            .preferredColorScheme(appearance == "Light" ? .light : appearance == "Dark" ? .dark : nil)
    }
}

struct WorkspaceView: View {
    @EnvironmentObject private var store: WorkspaceStore
    @State private var selection: UUID?
    @State private var favorites = false
    @State private var selectedTag: String?
    @State private var search = ""
    @State private var adding = false
    @State private var storageWarningDismissed = false
    private var tags: [String] { Set(store.items.flatMap { $0.tags ?? [] }).sorted() }
    private var visible: [WorkspaceItem] {
        WorkspaceCodec.filtered(store.items, query: search, favorites: favorites, tag: selectedTag, tagIndex: store.tagIndex)
    }

    var body: some View {
        Group {
            #if os(macOS)
            NavigationSplitView { library.navigationSplitViewColumnWidth(min: 260, ideal: 300, max: 380) } detail: {
                if let selection { ItemDetail(id: selection) }
                else { introduction }
            }.frame(minWidth: 760, minHeight: 540)
            #else
            TabView {
                NavigationStack { library }.tabItem { Label("Library", systemImage: "square.stack") }
                NavigationStack { PreferencesView() }.tabItem { Label("Settings", systemImage: "slider.horizontal.3") }
            }
            #endif
        }
        .sheet(isPresented: $adding) {
            ItemEditor(item: WorkspaceItem(title: "", note: "", category: "Personal")).environmentObject(store)
        }
        .alert("Local storage needs attention", isPresented: Binding(get: { store.storageError != nil && !storageWarningDismissed }, set: { if !$0 { storageWarningDismissed = true } })) {
            Button("Keep data unchanged", role: .cancel) { }
        } message: { Text(store.storageError ?? "") }
    }
    private var library: some View {
        List(selection: $selection) {
            Section {
                VStack(alignment: .leading, spacing: 10) {
                    Eyebrow(text: "Your local workspace")
                    Text("Small ideas.\nRoom to grow.").font(.largeTitle.bold()).lineLimit(nil).fixedSize(horizontal: false, vertical: true)
                    Text("\(store.items.filter(\.isComplete).count) completed · \(store.items.count) in your library")
                        .font(.subheadline).foregroundStyle(.secondary)
                }.padding(.vertical, 16)
                Toggle("Favorites only", isOn: $favorites)
                Picker("Tag", selection: $selectedTag) {
                    Text("All tags").tag(nil as String?)
                    ForEach(tags, id: \.self) { tag in Text(tag).tag(Optional(tag)) }
                }.accessibilityIdentifier("workspace.tag-filter")
            }
            Section("Library") {
                if visible.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        Label(store.items.isEmpty ? "A fresh page" : "No matching items", systemImage: "tray")
                        Text(store.items.isEmpty ? "Add your first note." : "Clear the search or change the tag and favorites filters.").font(.subheadline).foregroundStyle(.secondary)
                        if !store.items.isEmpty {
                            Button("Clear filters") { search = ""; selectedTag = nil; favorites = false }
                        }
                        Button("New item") { adding = true }
                    }.padding(.vertical, 16)
                }
                ForEach(visible) { item in
                    #if os(macOS)
                    ItemRow(item: item).tag(item.id)
                    #else
                    NavigationLink { ItemDetail(id: item.id) } label: { ItemRow(item: item) }
                    #endif
                }
            }
        }
        .navigationTitle("Fieldnotes")
        .searchable(text: $search, prompt: "Title, note, category or tag")
        .onChange(of: tags) { available in
            if let selectedTag, !available.contains(selectedTag) { self.selectedTag = nil }
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { adding = true } label: { Label("New item", systemImage: "plus") }.accessibilityIdentifier("workspace.add")
                #if os(macOS)
                .keyboardShortcut("n", modifiers: .command)
                #endif
            }
        }
    }
    private var introduction: some View {
        VStack(alignment: .leading, spacing: 24) {
            Eyebrow(text: "Made for the small beginnings")
            Text("Keep a thought.\nMake it something.").font(.system(.largeTitle, design: .serif).bold())
            Text("A working native starter with a local library, editable notes, favorites and settings. Your next app can start here.")
                .font(.title3).foregroundStyle(.secondary)
            Button { adding = true } label: { Label("Create an item", systemImage: "plus") }.buttonStyle(.borderedProminent)
            Divider()
            Label("Local data", systemImage: "internaldrive")
            Label("Native controls", systemImage: "cursorarrow.click")
            Label("Reduced-motion aware", systemImage: "accessibility")
        }.padding(40).frame(maxWidth: 650, alignment: .leading).frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
