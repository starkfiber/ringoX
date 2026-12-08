# Native Kit — one useful app, two native experiences

The included **Fieldnotes** sample is a small local-first library. It is an original SwiftUI implementation, not a rendered webpage or a set of screenshots. Create an iOS or macOS project with `create`; all six Swift source files become yours to edit.

## What the sample does

- Browse three editable example notes in a native list.
- Search titles, notes, categories and tags. Combine favorites and tag filters.
- Edit tags as a comma-separated list. Previously saved notes load with no tags.
- Create, edit, favorite, complete and delete an item with explicit confirmation.
- Save changes locally in this app's preferences, then reload them next launch.
- Choose System, Light or Dark appearance in native settings.
- Show an actionable empty/search state; protect unreadable stored data from automatic overwrite.

No network, account, camera, microphone, purchases or user-file access is requested. This small demonstration is not a full document database. Preferences are local app state, not a backup. For large collections, move persistence behind an asynchronous repository and use a database with migration tests.

## Native navigation

**iPhone:** Library and Settings tabs, a navigation stack, item details, edit sheets, a large-title library and a native search field. Swipe-back and system sheet behavior remain native. The starter targets iOS 17+.

**Mac:** Sidebar/library and detail split view, keyboard selection, a New Item toolbar action with Command-N, selectable detail text and a separate Settings scene. The starter targets macOS 15+. The app entry preserves native sidebar and toolbar commands.

The shared item model and local store provide the behavior; navigation adapts to each platform. The Mac view is not an enlarged phone tab bar.

## The source map

| File | Responsibility | Adapt it for your app |
| --- | --- | --- |
| `App.swift` | App entry, navigation, list, search and empty state | Rename sections and introduce your workflow |
| `Models.swift` | Codable item, pure filtering and serialization | Add domain fields and migrations |
| `Store.swift` | Main-thread observable state, guarded local persistence | Replace with an asynchronous repository when needed |
| `DesignSystem.swift` | Tokens and reusable semantic item row | Define your brand and density |
| `Editor.swift` | Validated form, save/cancel and appearance settings | Add input validation and settings |
| `Detail.swift` | Reading, editing, favorite/completion and confirmed delete | Add real app actions |

## A deliberate visual language

Use semantic foreground and material surfaces. The example accent is warm clay, RGB 0.48/0.24/0.18; large titles, restrained serif display text and native body typography provide hierarchy. Text scales with the system. Spacing is 16 points between related content, 20-point content insets and a 20-point card radius. These are starting tokens, not fixed sizes for all content.

Native controls keep their system touch targets, hover/focus behavior and keyboard semantics. Color is accompanied by text or symbols. Long notes can scroll and be selected. Do not hide focus rings or replace buttons with tap gestures.

### Motion contract

- A favorite change uses a scoped 180 ms ease-in/out transaction.
- With Reduce Motion, that animation becomes `nil`.
- Navigation, tabs, sheets and dialogs keep native transitions.
- No perpetual animation, particle background or busy timer runs while idle.
- The kit does not claim measured 60/120 fps. Profile actual screens, scroll workloads and devices before a frame-rate claim.

## First acceptance session

1. Create an item with a title and multiline note; save, edit and cancel a second edit.
2. Search a word from the note; toggle Favorites only; test a zero-result search.
3. Favorite and complete the item; open it again and verify state.
4. Quit and relaunch; verify changes persist. Check a separate fresh app identity as well.
5. Delete only a disposable example item, cancel once and confirm once.
6. Check Light/Dark, large text, narrow windows, VoiceOver names and Reduce Motion.
7. On Mac, test Command-N and keyboard selection. On iPhone, test tabs, back navigation and sheet dismissal.

A created project is source, not a compiled or device-tested app. Check the release qualification report for which revision/platform actually ran. No benchmark from a smaller previous starter applies to this richer sample.
