import Foundation
import FieldnotesRF2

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

struct RF2TagIndex {
    private let ids: [String: UInt32]
    private let items: [WorkspaceItem]
    private let groups: [[UInt32]]
    private let groupByPosition: [Int]

    init(items: [WorkspaceItem]) {
        var ids: [String: UInt32] = [:]
        var groupIDs: [[UInt32]: Int] = [:]
        var groups: [[UInt32]] = []
        var positions: [Int] = []
        positions.reserveCapacity(items.count)
        for item in items {
            let encoded = (item.tags ?? []).map { tag in
                if let id = ids[tag] { return id }
                let id = UInt32(ids.count + 1)
                ids[tag] = id
                return id
            }.sorted()
            if let group = groupIDs[encoded] {
                positions.append(group)
            } else {
                let group = groups.count
                groupIDs[encoded] = group
                groups.append(encoded)
                positions.append(group)
            }
        }
        self.items = items
        self.ids = ids
        self.groups = groups
        groupByPosition = positions
    }

    func matching(_ tag: String) -> [WorkspaceItem] {
        guard let id = ids[tag] else { return [] }
        let matches = groups.map { Self.contains(id, in: $0) }
        var result: [WorkspaceItem] = []
        for position in items.indices where matches[groupByPosition[position]] {
            result.append(items[position])
        }
        return result
    }

    private static func contains(_ id: UInt32, in tags: [UInt32]) -> Bool {
        guard !tags.isEmpty else { return false }
        guard tags.count <= 12 else { return tags.contains(id) }
        // The first word is the additive inverse. RF² computes wrapping equality
        // for each tag and counts mismatches over the remaining input words.
        return withUnsafeTemporaryAllocation(of: UInt32.self, capacity: tags.count + 1) { words in
            words[0] = 0 &- id
            for (offset, value) in tags.enumerated() { words[offset + 1] = value }
            var mismatches: UInt32 = 0
            let status = rf2_eval(words.baseAddress, words.count, UInt32(tags.count), &mismatches, nil)
            return status == 0 ? mismatches < UInt32(tags.count) : tags.contains(id)
        }
    }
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
    static func filtered(_ items: [WorkspaceItem], query: String, favorites: Bool, tag: String? = nil, tagIndex: RF2TagIndex? = nil) -> [WorkspaceItem] {
        let candidates = tag.map { (tagIndex ?? RF2TagIndex(items: items)).matching($0) } ?? items
        if !favorites && query.isEmpty { return candidates }
        return candidates.filter { item in
            let tags = item.tags ?? []
            return (!favorites || item.isFavorite)
                && (query.isEmpty || ([item.title, item.note, item.category] + tags).joined(separator: " ").localizedCaseInsensitiveContains(query))
        }
    }
}
