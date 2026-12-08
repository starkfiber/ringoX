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

## Embedded filtering

The scaffold includes the RF² Core source and its generated C11 kernel as a local SwiftPM target. Swift assigns numeric IDs to tag strings using the same equality as the native app. The kernel compares each encoded ID with the query ID using wrapping addition and `NONZERO`. Its result determines membership for normal notes with up to twelve tags. The app uses the Swift result if the kernel refuses an input. The index is refreshed when notes change. It groups equivalent tag lists, so each distinct list invokes the kernel once per query. Results follow the original note order. Untagged queries use the existing Swift search and favorites logic.

The C11 emitter is RiverFlow's reference backend. Its generated source is linked by Clang into the app and has no RF² subprocess, remote dependency, or JIT. The optional MCP verification tool continues to use a pinned standalone native RF² executable.

To regenerate the kernel from RiverFlow revision `d95975a7910f92d544cf5ec891a4884803872abd`:

```sh
node /path/to/RiverFlow/bin/rf2.mjs emit-c templates/rf2/tag-membership.flow templates/rf2/tag-membership.c
```

For an isolated Mac benchmark, run `scripts/native-store-tests.py --benchmark-tags` through CachePlus. The fixture compares identical match lists and reports a warmed per-query median for Swift string membership and the indexed RF² app path. Index creation is measured separately.

## Original per-note benchmark on macOS

The optimized test exercised four queries, including an absent tag and canonically equivalent Unicode. The result lists were identical. Each median uses nine trials with alternating engine order and 80 queries per trial. RF² timings use the app's cached index. Swift scans the stored strings directly.

| Notes | Swift median | RF² median | RF² index setup |
| --- | --- | --- | --- |
| 100 | 0.0066 ms | 0.0160 ms | 0.414 ms |
| 1,000 | 0.0430 ms | 0.1038 ms | 0.278 ms |
| 10,000 | 0.4243 ms | 1.0526 ms | 1.789 ms |

Swift was faster for this workload. The RF² integration remains active as the requested native path. The filter, normalization and persistence passed in the running Mac app. The iPhone build links the same kernel and declares iOS 16.0 as its minimum. Physical iPhone interaction remains unverified because no compatible development provisioning profile was available for the test bundle.


## Grouped benchmark on macOS

Grouping removes duplicate kernel calls without storing query results. The baseline is the direct Swift string scan. At each size, the shared fixture has two tag sets. The unique fixture adds a distinct tag to each note. Both use the same four queries, nine trials and 80 queries per trial as the original benchmark. The result IDs matched in order. Values are medians per query in milliseconds.

| Notes | Shared Swift | Shared RF² | Unique Swift | Unique RF² |
| --- | --- | --- | --- | --- |
| 100 | 0.00466 | 0.00103 | 0.00478 | 0.00178 |
| 1,000 | 0.04207 | 0.00719 | 0.04336 | 0.01523 |
| 10,000 | 0.42592 | 0.07037 | 0.44014 | 0.15487 |

At 10,000 notes, index setup took 1.780 ms for shared tags and 3.276 ms for unique tags. Repeated queries reuse the index. These timings compare the complete indexed RF² path with a direct scan on this Mac. A Swift implementation using the same index would be a separate comparison.
