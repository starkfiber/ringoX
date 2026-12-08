# Engineer one useful behavior at a time

Inspect the current project before editing: targets, deployment versions, Swift mode, dependencies, capabilities, scripts and tests. Preserve its architecture unless the task needs a change.

## Own state deliberately

Keep transient view state close to the interface, shared application state in an explicit model, and durable data in a persistence layer. Avoid duplicate sources of truth between a view, service and store. Define stable item identity and selection behavior before adding navigation.

## Keep work off the main path

Use structured async work for I/O and respect cancellation. Keep UI-owned mutations on the appropriate actor. Do not put blocking network, hashing or long file operations in a render/body path. Prevent stale responses from replacing a newer selection. Observe behavior before making concurrency claims.

## Persistence and failure

Specify what survives relaunch, what can be rebuilt and what is unique. Handle validation and partial failure explicitly. Preserve user input through retries. Version stored data deliberately; test migration with a fixture, not the only live database.

## Build and debug

Inspect tools and review the build plan. Generated output belongs in the selected mounted cache; source, keys and unique deliverables do not. For a failure, reduce to a concrete trigger, inspect local diagnostics and fix the smallest responsible layer. Keep the original error and failed approach in local evidence.

## Prove the change

Run checks appropriate to the behavior. Distinguish compiler success, signature verification, install completion and actual app interaction. A source fingerprint checks boundaries; it is not an atomic filesystem snapshot. A successful transport response can still contain a blocked/failed operation status.
