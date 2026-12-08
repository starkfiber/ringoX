import SwiftUI

struct ItemEditor: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var store: WorkspaceStore
    @State var item: WorkspaceItem
    var body: some View {
        NavigationStack {
            Form {
                Section("The idea") {
                    TextField("Title", text: $item.title).accessibilityIdentifier("item.title")
                    TextField("Category", text: $item.category)
                    TextEditor(text: $item.note).frame(minHeight: 140).accessibilityLabel("Notes")
                }
                Section("Organization") {
                    Toggle("Favorite", isOn: $item.isFavorite)
                    Toggle("Completed", isOn: $item.isComplete)
                }
            }
            .navigationTitle("Edit item")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { if store.save(item) { dismiss() } }
                        .disabled(item.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || store.storageError != nil)
                        .accessibilityIdentifier("item.save")
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 440, minHeight: 420)
        #endif
    }
}

struct PreferencesView: View {
    @AppStorage("ringox.appearance") private var appearance = "System"
    var body: some View {
        Form {
            Section("Appearance") {
                Picker("Theme", selection: $appearance) {
                    Text("System").tag("System"); Text("Light").tag("Light"); Text("Dark").tag("Dark")
                }
            }
            Section("About this starter") {
                Text("Your items are stored locally in this app's preferences. No account or network connection is used.")
                Text("A sample foundation, ready for your own data layer and product behavior.").foregroundStyle(.secondary)
            }
        }.padding().navigationTitle("Settings")
        #if os(macOS)
        .frame(width: 420, height: 260)
        #endif
    }
}
