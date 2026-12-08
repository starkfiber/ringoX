import SwiftUI

struct ItemDetail: View {
    @EnvironmentObject private var store: WorkspaceStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let id: UUID
    @State private var editing = false
    @State private var deleting = false
    private var item: WorkspaceItem? { store.items.first { $0.id == id } }
    var body: some View {
        Group {
            if let item {
                ScrollView {
                    VStack(alignment: .leading, spacing: 24) {
                        Eyebrow(text: item.category)
                        Text(item.title).font(.largeTitle.weight(.bold)).textSelection(.enabled)
                        Label(item.isComplete ? "Completed" : "In progress", systemImage: item.isComplete ? "checkmark.circle.fill" : "circle.dashed")
                            .font(.subheadline).foregroundStyle(.secondary)
                        if let tags = item.tags, !tags.isEmpty {
                            Label(tags.joined(separator: ", "), systemImage: "tag")
                                .font(.subheadline).foregroundStyle(.secondary)
                                .accessibilityIdentifier("item.tag-list")
                        }
                        Divider()
                        Text(item.note.isEmpty ? "No notes yet. Edit this item to add a little context." : item.note)
                            .font(.body).lineSpacing(6).textSelection(.enabled)
                        HStack {
                            Button(item.isFavorite ? "Remove favorite" : "Add favorite", systemImage: item.isFavorite ? "star.fill" : "star") {
                                var changed = item; changed.isFavorite.toggle()
                                withAnimation(Kit.motion(reduced: reduceMotion)) { store.save(changed) }
                            }.accessibilityIdentifier("item.favorite")
                            Spacer()
                            Button(item.isComplete ? "Reopen" : "Complete") {
                                var changed = item; changed.isComplete.toggle(); store.save(changed)
                            }.buttonStyle(.bordered)
                        }
                        Text("Updated \(item.updatedAt.formatted(date: .abbreviated, time: .shortened))").font(.caption).foregroundStyle(.secondary)
                    }.padding(Kit.inset).frame(maxWidth: 760, alignment: .leading).frame(maxWidth: .infinity)
                }
                .navigationTitle("Item")
                .toolbar {
                    Button("Edit", systemImage: "pencil") { editing = true }.accessibilityIdentifier("item.edit")
                    Button("Delete", systemImage: "trash", role: .destructive) { deleting = true }
                }
                .sheet(isPresented: $editing) { ItemEditor(item: item).environmentObject(store) }
                .confirmationDialog("Delete this item?", isPresented: $deleting, titleVisibility: .visible) {
                    Button("Delete item", role: .destructive) { store.remove(item.id) }
                } message: { Text("This removes the selected item from this app's local library.") }
            } else {
                VStack(spacing: 12) {
                    Image(systemName: "square.and.pencil").font(.largeTitle).foregroundStyle(.secondary)
                    Text("A little room for your next idea.").font(.title2)
                    Text("Select an item from the library.").foregroundStyle(.secondary)
                }.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }
}
