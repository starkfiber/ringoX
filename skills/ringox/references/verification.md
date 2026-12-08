# Separate the checks that prove different things

| Check | What it establishes | What it does not establish |
| --- | --- | --- |
| Source inspection | Configuration and heuristic review leads | Compiled correctness or usability |
| Build | Selected compiler/toolchain completed | Working app behavior |
| Signature/profile check | Observed artifact identity and profile fields | App Review acceptance or safe data migration |
| Install callback | Selected installer reported completion | Launch, network, UI or data preservation |
| Container comparison | Selected metadata and available small hashes match | Full large-file backup integrity |
| Real interaction | Observed behavior in the tested scenario | Untested platforms or all future conditions |

Use synthetic fixtures and exact inputs. Exercise meaningful failures: changed source, missing artifacts, cancellation, unknown completion and ownership races. Keep receipts tied to source and artifact identity. For a device update preserve unique data independently, check bundle/team/profile, install explicitly and compare before/after evidence.

For UI work check the actual window or device: navigation, text input, layout sizes, focus, appearance and relevant states. Save useful screenshots without exposing unrelated personal content. Do not infer an accessibility pass from a source pattern or claim a performance improvement without comparable measurements.
