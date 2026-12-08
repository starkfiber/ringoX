# Contributing

Use Node 22+ and run `node --test tests/*.test.mjs`. Keep tests synthetic and local; never commit device IDs, app containers, profiles, keys or a real user project. Native qualification requires explicit local consent, exact app identity and a protected-app inventory. Use a disposable cache for generated output. Add a regression for a meaningful failure boundary and record what was actually tested. Update CLI/MCP documentation together. Do not change installed plugins or publish from a test.

## Keep the public interfaces aligned

Use Node 22+. After a tool-schema change, run `node scripts/reference.mjs` to update the generated reference, then `node scripts/reference.mjs --check` and `node --test tests/*.test.mjs`. Exercise `node examples/agent-workflow.mjs` without a project for a read-only client smoke test.

Preview `site/` with a localhost static server. Check the walkthrough tabs, keyboard navigation, copy controls, reduced motion and narrow layouts. Product screenshots must be actual product output, with recorded metrics labelled and private paths removed.

## Native store checks

On a Mac with the Apple toolchain and an admitted mounted CachePlus backend:

```sh
python3 vendor/cacheplus/bank.py run ringox-native-store -- python3 scripts/native-store-tests.py
```

The small executable uses a random test-only preferences suite. It tests create/edit, validation, favorites/search, persistence, delete, serialization and refusal to overwrite unreadable data. It does not test iPhone UI, system accessibility settings or signing. No free-space floor is lowered by the script. For doc updates also run `node scripts/docs-site.mjs --check`.
