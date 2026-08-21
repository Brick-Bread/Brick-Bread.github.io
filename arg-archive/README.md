# NOT A WEBSITE // Field Archive

A static, searchable archive generated from the local `notawebsite-audit` research dataset. It preserves the discovery catalog, every HTTP attempt, and raw response bodies while presenting all 326 codes as source-linked, depth-ranked dossiers. Identical responses remain grouped, with per-code research selectable inside each group.

The site is designed to work directly on GitHub Pages with no build step.

## Local preview

Run a static file server from the repository root, then open `/arg-archive/`:

```sh
python3 -m http.server 8000
```

Raw source data lives in `data/catalog.json`, `data/audit.jsonl`, and `data/responses/`.
`data/recovery.json` records the full-response recovery pass for codes whose original
captures contained only a 1 MiB HTTP range fragment. Original fragments are retained;
recovered copies are SHA-256 and media-container verified.

`data/research.json` contains the depth rubric, per-code findings, repeat/state notes,
and source links. Regenerate it after catalog or audit changes with:

```sh
node arg-archive/tools/build-research.mjs
```

Community interpretations are labeled separately from locally verified capture evidence.
