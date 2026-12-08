import Foundation

struct WorkspaceItem: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var title: String
    var note: String
    var category: String
    var isFavorite: Bool = false
    var isComplete: Bool = false
    var updatedAt: Date = Date()
    // Optional storage lets existing notes decode without a migration write.
    var tags: [String]? = nil

    static let examples: [WorkspaceItem] = [
        .init(title: "A quieter morning", note: "Make room for a small, useful idea. This is editable sample content.", category: "Personal", isFavorite: true, tags: ["ideas", "daily"]),
        .init(title: "Sketch the first screen", note: "One clear action. Native navigation. Enough room to read.", category: "Design", tags: ["ideas", "design"]),
        .init(title: "Take it for a walk", note: "Try the app on a real device, with larger text and reduced motion.", category: "Research", tags: ["testing"])
    ]
}

enum WorkspaceCodec {
    static func decode(_ data: Data) throws -> [WorkspaceItem] {
        try JSONDecoder().decode([WorkspaceItem].self, from: data)
    }
    static func encode(_ items: [WorkspaceItem]) throws -> Data {
        try JSONEncoder().encode(items)
    }
    static func normalizedTags(_ tags: [String]) -> [String] {
        var seen = Set<String>()
        return tags.compactMap { raw in
            let tag = String(raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased().prefix(32))
            return !tag.isEmpty && seen.insert(tag).inserted ? tag : nil
        }.prefix(12).map { $0 }
    }
    static func filtered(_ items: [WorkspaceItem], query: String, favorites: Bool, tag: String? = nil) -> [WorkspaceItem] {
        items.filter { item in
            let tags = item.tags ?? []
            let searchable = ([item.title, item.note, item.category] + tags).joined(separator: " ")
            return (!favorites || item.isFavorite)
                && (tag.map { tags.contains($0) } ?? true)
                && (query.isEmpty || searchable.localizedCaseInsensitiveContains(query))
        }
    }
}
