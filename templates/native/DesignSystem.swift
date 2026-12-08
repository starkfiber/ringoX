import SwiftUI

// Semantic surfaces adapt to appearance. Motion is scoped to the changed value.
enum Kit {
    static let accent = Color(red: 0.48, green: 0.24, blue: 0.18)
    static let gap: CGFloat = 16
    static let inset: CGFloat = 20
    static let radius: CGFloat = 20
    static func motion(reduced: Bool) -> Animation? {
        reduced ? nil : .easeInOut(duration: 0.18)
    }
}

struct Eyebrow: View {
    let text: String
    var body: some View {
        Text(text.uppercased()).font(.caption.weight(.semibold)).tracking(1.5).foregroundStyle(.secondary)
    }
}

struct ItemRow: View {
    let item: WorkspaceItem
    var body: some View {
        HStack(spacing: Kit.gap) {
            Image(systemName: item.isComplete ? "checkmark.circle.fill" : "doc.text")
                .font(.title3).foregroundStyle(.secondary).frame(width: 28).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 5) {
                Text(item.title).font(.headline).lineLimit(2)
                Text(item.category).font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            if item.isFavorite { Image(systemName: "star.fill").foregroundStyle(.secondary).accessibilityLabel("Favorite") }
        }.padding(.vertical, 8)
        .accessibilityElement(children: .combine)
    }
}
