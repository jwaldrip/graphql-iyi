# Changelog

## Unreleased

- The thin path: classes marked `graphql_type` build an engine, `Http.answer` serves `POST application/json`, `HTTPTransport` and the typed client ask it, and the parser reads operations with variables, aliases, arguments, nested selections and literal values.
- `encoding`: `Encoder` and `Decoder` for incremental delivery V2 (`incrementalSpec=v0.2`) and Legacy (`deferSpec=20220824`); `Assembler` now applies entries for ids announced in the same payload.
