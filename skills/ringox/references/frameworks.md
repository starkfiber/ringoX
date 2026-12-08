# Choose frameworks from the product requirement

Start with the behavior to deliver. Add only the frameworks and capabilities needed for that behavior, and verify availability against the selected deployment target.

- **SwiftUI:** native navigation, view state and adaptive presentation. Use UIKit/AppKit interop where it solves a concrete platform issue.
- **Foundation / URLSession:** data modeling and network operations. Specify timeout, cancellation and user-visible failure behavior.
- **Persistence:** choose a deliberate local format or database suited to the project. Test migrations before touching unique user data.
- **System integrations:** notifications, app intents, widgets, media, purchases or health features require their own capabilities, permissions and device acceptance. A keyword match does not enable them.

Review entitlements as access changes. Keep provisioning and app identity explicit; do not add capabilities simply to make a build error disappear. RingoX’s entitlement diff reports changed keys as review leads, not a security verdict. Use Apple’s current primary documentation and the installed SDK for exact API contracts.
