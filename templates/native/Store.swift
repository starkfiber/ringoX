import SwiftUI

@MainActor
final class WorkspaceStore: ObservableObject {
    @Published private(set) var items: [WorkspaceItem] = [] {
        didSet { tagIndex = RF2TagIndex(items: items) }
    }
    private(set) var tagIndex = RF2TagIndex(items: [])
    @Published var storageError: String?
    private let defaults: UserDefaults
    private let key = "ringox.workspace.v1"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        // A small local example. Move large stores behind an asynchronous repository.
        if let data = defaults.data(forKey: key) {
            do { items = try WorkspaceCodec.decode(data) }
            catch { storageError = "Saved items could not be read. The original data has been kept." }
        } else { items = WorkspaceItem.examples }
        tagIndex = RF2TagIndex(items: items)
    }
    @discardableResult
    func save(_ item: WorkspaceItem) -> Bool {
        var next = items
        var updated = item
        updated.title = item.title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !updated.title.isEmpty, storageError == nil else { return false }
        updated.tags = WorkspaceCodec.normalizedTags(updated.tags ?? [])
        updated.updatedAt = Date()
        if let index = next.firstIndex(where: { $0.id == item.id }) { next[index] = updated }
        else { next.insert(updated, at: 0) }
        return commit(next)
    }
    @discardableResult
    func remove(_ id: UUID) -> Bool { commit(items.filter { $0.id != id }) }
    private func commit(_ next: [WorkspaceItem]) -> Bool {
        guard storageError == nil else { return false }
        do {
            let data = try WorkspaceCodec.encode(next)
            defaults.set(data, forKey: key)
            items = next
            return true
        } catch { storageError = "The change could not be saved. Your previous items are unchanged."; return false }
    }
}
