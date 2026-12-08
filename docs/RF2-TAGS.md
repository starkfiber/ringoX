# Verify Fieldnotes tags with RF²

New Fieldnotes starters include editable tags. Separate tags with commas in the note editor. The store trims whitespace, lowercases tags, removes duplicates and keeps up to twelve tags of up to 32 characters. The library's Tag menu combines with Favorites and search. Search also matches tag text. Previously saved notes without a tags field still load.

The Swift app owns tag filtering and persistence. The optional RingoX bridge checks the resulting match count with a fixed native RF² program. For the bundled example and an added test note, filtering the four notes by `ideas` yields `0110`, one bit per note in library order. The tool passes only those integers to RF².

## Call the bridge

Configure `RINGOX_RF2_BIN` with the absolute path to your reviewed RF² executable and `RINGOX_RF2_SHA256` with its SHA-256. The tool checks the pin before spawning the local stdio process. It has a five-second timeout and accepts at most 512 bits.

```sh
sh bin/ringox rf2-tags --matches 0110 --expectedCount 2
```

Via MCP or the JavaScript client, call `ringox_rf2_tag_check` with `{"matches":"0110","expectedCount":2}`. The returned receipt includes the runtime version, number of records and matched count. Missing runtime configuration, changed executable, unexpected program arguments and incorrect expected counts return errors.

Run the native fixture with `scripts/native-store-tests.py` through CachePlus for the actual Swift match mask. The native bridge verifies the aggregate count. The Swift fixture checks the identity and order of the matching notes, migration of legacy notes, tag persistence, case normalization and combined filtering.
