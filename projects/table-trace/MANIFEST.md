# Table Trace manifest v1

The migration manifest is a review document. It cannot rewrite an input file. One-based positions always refer to the original header order in that snapshot.

Run `node tools-local/compare.mjs samples/december.csv samples/january.csv` with Node 22 or later. Redirect standard output to a JSON file to keep the manifest. The bundled ESM release runs without installing packages.

## Fields

| Field | Meaning |
| --- | --- |
| format | The literal string `table-trace/v1`. |
| status | `ready` for unchanged names or pure reordering. `review` for a proposed rename, addition, removal or conflict. `invalid` for malformed input. |
| source and target | Original headers, logical data row count, first 20 structural issues, number of omitted issues. The count stops at fatal syntax errors. |
| columns | One entry per target field in target order if input is valid. Each entry has position, nullable origin, kind and a moved flag. |
| removed | Positions in the source with no target. Collision members are reported separately. |
| conflicts | A kind and lists of source and target positions requiring review. A list may be empty if the group exists only on the other side. |

Column kinds are `keep`, `rename`, `add` and `resolve`. Moving a column is independent of changing its name. Only keeps and suggested renames have an origin. An invalid profile yields empty comparison arrays. A review result may still contain unresolved positions.

## Matching

A candidate key uses Unicode NFC, default lowercase, NFC again, then removes whitespace, hyphens, underscores and dots. The JS host provides normalization and Unicode lowercase through a single MoonBit foreign function. Accents, digits and other punctuation remain significant. Names with compatible keys but different spelling produce a suggested rename only when exactly one label on each side owns the key. A repeated key on either side blocks the whole group, even if one spelling matches exactly. Field names that collapse to empty require a name. No positional guess fills a missing origin.

The scan discards cell values. Comma-delimited UTF-8 input may contain a BOM, quoted line breaks and doubled quote escapes. Bare empty lines are ignored. Nonempty whitespace, including on an otherwise empty line, counts as content. Each side supports 256 columns and 524,288 UTF-16 code units. The CLI also checks a two MiB byte limit before reading. No cell types, aliases, delimiter inference or semantic equivalence are inferred.

The CLI exits 0 for a valid review or ready manifest, 2 for an invalid manifest, and 1 for invocation, input or read errors. File paths are absent from output. The header labels remain in the report. Review those labels before sharing.

## Rebuild

1. Install the MoonBit CLI with JS standard library. This version was tested with MoonBit v1.0.0-rc3 and moon 0.1.20261218.
2. Run `moon check --target js`, `moon test --target js` and `moon build --target js --release`.
3. Install the developer-only formatter in a separate directory with `npm install --prefix .build-tools --ignore-scripts --no-package-lock --no-save esbuild@0.27.4`. Point MOON_HOME at the MoonBit installation if it is outside the default user directory.
4. Run `node tools-local/package-engine.mjs .build-tools` to rebuild the compact ESM output and license notices, then `node --test engine.test.mjs`. Exclude `.build-tools` and `_build` from commits.

Original project source is MIT licensed. Generated runtime code carries the MoonBit standard library [license and notices](third-party.html).
