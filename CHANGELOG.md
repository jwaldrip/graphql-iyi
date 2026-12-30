# Changelog

## Unreleased

- The thin path: classes marked `graphql_type` build an engine, `Http.answer` serves `POST application/json`, `HTTPTransport` and the typed client ask it, and the parser reads operations with variables, aliases, arguments, nested selections and literal values.
- `encoding`: `Encoder` and `Decoder` for incremental delivery V2 (`incrementalSpec=v0.2`) and Legacy (`deferSpec=20220824`); `Assembler` now applies entries for ids announced in the same payload.
- `Limits` are enforced before any resolver runs, with safe defaults (depth 32, fragment depth 64, cost 100000, tokens 15000); aliases and introspection can be limited too.
