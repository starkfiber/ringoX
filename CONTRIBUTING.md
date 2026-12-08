# Contributing

Use Node 22+ and run `node --test tests/*.test.mjs`. Keep tests synthetic and local; never commit device IDs, app containers, profiles, keys or a real user project. Native qualification requires explicit local consent, exact app identity and a protected-app inventory. Use a disposable cache for generated output. Add a regression for a meaningful failure boundary and record what was actually tested. Update CLI/MCP documentation together. Do not change installed plugins or publish from a test.

## Keep the public interfaces aligned

Use Node 22+. After a tool-schema change, run `node scripts/reference.mjs` to update the generated reference, then `node scripts/reference.mjs --check` and `node --test tests/*.test.mjs`. Exercise `node examples/agent-workflow.mjs` without a project for a read-only client smoke test.

Preview `site/` with a localhost static server. Check the walkthrough tabs, keyboard navigation, copy controls, reduced motion and narrow layouts. Product screenshots must be actual product output, with recorded metrics labelled and private paths removed.
