# NOT A WEBSITE // Field Archive

A static, searchable archive generated from the local `notawebsite-audit` research dataset. It preserves the discovery catalog, HTTP audit log, and raw response bodies while presenting them through a spoiler-aware evidence index.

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
