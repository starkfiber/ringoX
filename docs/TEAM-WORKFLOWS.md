# Grow a repeatable native workflow

Start with one useful app behavior and one known target. Scale repeatability before concurrency.

## Commit the recipe, not the machine

Keep app source and a reviewed `blueprint.json` in your project repository. Record the intended toolchain version, SDK target and reviewed xtool digest when used. Each developer supplies their own mounted cache and authorized signing setup. Never commit signing keys, profiles, app containers or raw private receipts.

## Use the same interfaces in scripts

A local JavaScript wrapper can list schemas, preflight a project, call the build tool and inspect status. Your CI or agent harness should retain the receipt, source identity and artifact identity needed for review. Do not label a process exit as user acceptance.

Run independent work only when storage, CPU and tool ownership allow it. Per-device leases coordinate participating ringoX operations; they do not lock out Xcode, a person or another tool. Expired/uncertain leases are not silently evicted. Reconcile the actual device state before retrying an uncertain install.

## Make design review repeatable

Write the intended user journey and the few states that matter. Review platform navigation, text scaling, focus and motion behavior, then exercise those in the actual app. Keep screenshots and acceptance notes tied to the built artifact. Use synthetic fixtures for public examples; keep private app data and identifiers out of releases.

## Recover intelligently

Use `recover-build` to inspect supported interrupted completed builds before creating another job. Recovery requires matching source/artifact evidence and a retained deliverable. It does not resurrect missing output or bypass a live owner. Hash-chain receipts help detect edits relative to a trusted head; they are not signed attestation.

## Keep claims proportional to measurement

RingoX is a local workflow layer. It does not currently provide a hosted team scheduler, remote module cache, secret manager, fleet manager or notarized desktop distribution. Add your own reviewed orchestration around the public API rather than disguising those as built-in features. Compare tools on the same workload before publishing speed claims.
