# Changelog

## Unreleased

- The thin path: classes marked `graphql_type` build an engine, `Http.answer` serves `POST application/json`, `HTTPTransport` and the typed client ask it, and the parser reads operations with variables, aliases, arguments, nested selections and literal values.
