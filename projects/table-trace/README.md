# Table Trace

A CSV export changes overnight. Which columns moved, which were renamed and which would lose data if you copied by position? Table Trace compares two snapshots and produces a reviewable migration manifest. It scans data rows for structural problems and keeps their values out of the report.

[Open the workbench](https://winterlabs.srv1165436.hstgr.cloud/table-trace/) · [Watch the short demo](https://winterlabs.srv1165436.hstgr.cloud/table-trace/watch.html) · [MoonBit Online Open Source Hackathon](https://moonbitlang.github.io/Hackathon2026/)

## Try it

1. Compare the two fictional monthly order exports. Follow the crossing blue line from City to its new position. Select Full Name to see why the match to full_name is only a suggestion.
2. Load **Duplicate fields**. The source contains two spellings of the account identifier. Both are marked for review. Change the first into legacy_id to make the other a unique candidate.
3. Load **Broken record**. The third logical record lacks the third field. Add a comma and a quantity. Export becomes available again.
4. Switch to **JSON** and download the manifest. All positions start at one.

Paste text directly into either editor, use the file button or drop a UTF-8 CSV file onto an editor. The workbench does not upload, persist or modify your files. Reloading clears edits. Header names remain in the exported document, so check the names before sharing a manifest.

## Run locally

Use Node 22 or newer. A precompiled release of the MoonBit engine is included, so the workbench and command line need no package install.

```sh
node tools-local/compare.mjs samples/december.csv samples/january.csv
node --test engine.test.mjs
python -m http.server 8080 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8080/). The CLI writes JSON to standard output. Exit 0 means a complete comparison, 2 indicates structural errors, and 1 indicates a file or invocation problem.

## How the engine works

- **csv.mbt** implements a four-state scanner. It retains the first nonempty record as headers. Later records contribute counts and field diagnostics. Quoted commas, escaped quotes, a UTF-8 BOM and embedded line endings are supported.
- **align.mbt** groups candidate labels by spelling after Unicode normalization, lowercasing and removal of whitespace, dots, hyphens and underscores. Only a unique pair gets an origin. Collisions on either side block every member of the group. The original names remain available for inspection.
- **engine.mjs** is the bundled JS-target build of the two MoonBit modules. One foreign function asks the JavaScript host for Unicode NFC and lowercase operations. The browser and CLI call the same compiled entry point. The only developer dependency used for packaging is esbuild 0.27.4 for whitespace formatting.
- **workspace.mjs** reads files, draws the connections and exports the result. The view uses positioned SVG curves with keyboard-selectable endpoints.

Run `moon check --target js`, `moon test --target js` and `moon build --target js --release` with the MoonBit JS standard library installed. The [manifest guide](MANIFEST.md) lists all fields, assumptions and rebuild instructions. Tests cover quote transitions, row errors, duplicate groups, Unicode, added and removed labels, every order of five fields and CLI parity.

## Scope

This is a structural comparison for comma-separated UTF-8 files. Each snapshot can have up to 256 columns and 524,288 UTF-16 code units. File selection also has a 2 MiB byte limit. Empty physical lines outside quoted data are ignored. Spaces otherwise count. No type inference, semantic matching, migration execution or changes to source data take place. A suggested match still needs a human decision before using it in a real migration.

## Authorship and licensing

OpenAI Codex designed and implemented the MoonBit scanner and matcher, command line, browser UI, tests, docs and accompanying Motion Studio short for Ayush Ojha during the December 2026 round. OpenAI ImageGen assisted with visual concept exploration. The interface itself uses CSS, SVG and typography. The short uses application captures and original synthesized sound effects. No music is included.

The new source code is released under [MIT](LICENSE). The MoonBit runtime and standard library retain their [license and notices](third-party.html). [Inter](assets/OFL-inter.txt) and [IBM Plex Mono](assets/OFL-ibm-plex-mono.txt) are distributed under their SIL Open Font Licenses. Existing Winter Labs tools support browser tests, hosting and video production with [Motion Studio](https://github.com/sarupurisailalith/motion-studio).
