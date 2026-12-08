import Foundation

struct WorkspaceItem: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var title: String
    var note: String
    var category: String
    var isFavorite: Bool = false
    var isComplete: Bool = false
    var updatedAt: Date = Date()

    static let examples: [WorkspaceItem] = [
        .init(title: "A quieter morning", note: "Make room for a small, useful idea. This is editable sample content.", category: "Personal", isFavorite: true),
        .init(title: "Sketch the first screen", note: "One clear action. Native navigation. Enough room to read.", category: "Design"),
        .init(title: "Take it for a walk", note: "Try the app on a real device, with larger text and reduced motion.", category: "Research")
    ]
}

enum WorkspaceCodec {
    static func decode(_ data: Data) throws -> [WorkspaceItem] {
        try JSONDecoder().decode([WorkspaceItem].self, from: data)
    }
    static func encode(_ items: [WorkspaceItem]) throws -> Data {
        try JSONEncoder().encode(items)
    }
    static func filtered(_ items: [WorkspaceItem], query: String, favorites: Bool) -> [WorkspaceItem] {
        items.filter { item in
            (!favorites || item.isFavorite) && (query.isEmpty || (item.title + " " + item.note + " " + item.category).localizedCaseInsensitiveContains(query))
        }
    }
}
