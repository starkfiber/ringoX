import Foundation
import SwiftUI

@main
struct StoreChecks {
    @MainActor static func main() throws {
        let suite = "my.starkfiber.ringox.store-checks." + UUID().uuidString
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }
        let store = WorkspaceStore(defaults: defaults)
        assert(store.items.count == 3)
        var item = WorkspaceItem(title: "  Test note  ", note: "needle in a note", category: "Testing")
        assert(store.save(item))
        assert(store.items.first?.title == "Test note")
        item.title = "Changed"; item.isFavorite = true; item.isComplete = true
        assert(store.save(item))
        let loaded = WorkspaceStore(defaults: defaults)
        assert(loaded.items.count == 4 && loaded.items.first?.title == "Changed")
        assert(loaded.items.first?.isFavorite == true && loaded.items.first?.isComplete == true)
        assert(WorkspaceCodec.filtered(loaded.items, query: "needle", favorites: true).count == 1)
        assert(WorkspaceCodec.filtered(loaded.items, query: "NO RESULTS", favorites: false).isEmpty)
        let before = loaded.items
        item.title = "   "
        assert(!loaded.save(item) && loaded.items == before)
        assert(loaded.remove(item.id))
        assert(WorkspaceStore(defaults: defaults).items.count == 3)
        let decoded = try WorkspaceCodec.decode(WorkspaceCodec.encode(before))
        assert(decoded == before)
        let corrupt = Data("not-json".utf8)
        defaults.set(corrupt, forKey: "ringox.workspace.v1")
        let protected = WorkspaceStore(defaults: defaults)
        assert(protected.storageError != nil)
        assert(!protected.save(WorkspaceItem(title: "No overwrite", note: "", category: "Test")))
        assert(!protected.remove(UUID()))
        assert(defaults.data(forKey: "ringox.workspace.v1") == corrupt)
        print("PASS: create, edit, persistence, filter, favorites, completion, validation, delete, codec and corrupt-data protection")
    }
}
