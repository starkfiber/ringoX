# Adapt to the selected Apple platform

Execution qualification and design guidance are different. The current wrapper provides macOS, iOS and iOS-simulator routes; this guide does not certify other targets.

| Platform | Design and verification focus |
| --- | --- |
| iPhone | Touch, navigation stacks, safe areas, keyboard presentation, permissions and larger text. |
| iPad | Adaptive split layouts, keyboard/pointer input, resizing and selection continuity. |
| Mac | Window behavior, keyboard commands, visible focus, sidebar selection, menus and persistence across windows. |
| Apple Watch | Brief tasks, clear hierarchy and appropriate small-screen interaction; verify on the selected SDK/device. |
| Apple TV | Focus movement, remote input, large viewing distance and predictable return paths. |
| Apple Vision | Spatial layout, comfort, input and accessibility appropriate to the actual SDK and device. |

Share domain models and services when useful, then adapt presentation to the platform. Do not squeeze a desktop view into an iPhone or treat a touch action as a complete keyboard interaction. Inspect the project’s deployment targets and installed SDK before choosing APIs. Record unavailable platform checks rather than implying that a shared Swift source file proves all targets.
