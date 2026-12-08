# Design a native interface people can use

## Establish a direction

Start with the person’s task, the primary action and the information needed to complete it. Define a small visual system: semantic text styles, a spacing scale, one accent and a clear surface hierarchy. Use existing project tokens when present. Avoid applying a generic glass dashboard or oversized hero to every app.

## Use the platform’s navigation

On iPhone, prefer a navigation stack for drill-down tasks and a small set of tabs for real top-level destinations. On iPad and Mac, consider split navigation when people benefit from persistent context. Keep selection stable and back behavior predictable. Use native lists, forms, sheets, toolbars and menus before inventing custom equivalents.

## Make state part of the design

For each screen specify ready, loading, empty, recoverable failure and permission-denied behavior where relevant. A spinner needs a meaningful label and a cancellation path when appropriate. An error needs an explanation and an action. Do not discard work on retry. The included starter demonstrates state controls; it does not implement your network requests.

## Typography, touch and focus

Use semantic text styles and allow text to grow. Avoid fixed-height rows that clip larger text. Give touch controls adequate space; make keyboard focus and selection visible on Mac. Provide accessible names for icon-only controls. Do not rely on color alone to communicate status.

## Motion with a purpose

Use motion to explain a state transition, preserve orientation or acknowledge an action. Keep it restrained and respect Reduce Motion. Never add perpetual animation merely to imply that work is running. A progress display must represent actual work, or be clearly labeled as a demonstration.

## Accept the actual interface

Build the selected target, open it, and check narrow/wide layouts, larger text, light/dark appearance, keyboard/focus and the important interaction states. Source heuristics are review leads—not an aesthetic score or accessibility pass. Only enable a system-wide accessibility service when the user wants that test and approves its effect.

Reference: [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/). Match the current installed SDK and project deployment target before adopting an API.
