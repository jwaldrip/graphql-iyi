# Changelog

## 0.1.1

- The documentation builds on docs.iyi.dev. `Paged#connection` writes its return type, and `Dsl::Registry.no_error`, an internal helper, is no longer public.
- `graphql/validation/limits` compiles when it is the only module a file imports.
- CI builds the docs and imports each module alone.

## 0.1.0

The first release.

- The thin path: classes marked `graphql_type` build an engine, `Http.answer` serves `POST application/json`, `HTTPTransport` and the typed client ask it, and the parser reads operations with variables, aliases, arguments, nested selections and literal values.
- `encoding`: `Encoder` and `Decoder` for incremental delivery V2 (`incrementalSpec=v0.2`) and Legacy (`deferSpec=20220824`); `Assembler` now applies entries for ids announced in the same payload.
- `Limits` are enforced before any resolver runs, with safe defaults (depth 32, fragment depth 64, cost 100000, tokens 15000); aliases and introspection can be limited too.
- `language`: lexer, parser and printer for the September 2026 grammar (empty selection sets, descriptions on variables, directives on directive definitions) with graphql-js 17 error messages and a 200-level nesting ceiling; `Sdl.parse` and `Sdl.build` turn SDL into a `Schema`.
- Coercion of variables, arguments, literals and input values with graphql-js 17.2.0 messages, every variable error at once (up to 50), and a 64-level nesting limit.
- DSL: `Int64`, `DateTime`, `UUID`, `JSON` and `Upload` scalars; enum names, descriptions, deprecations and open enums; `graphql_type directives:` and `@[Arg]` on parameters; compile errors that name the field and the fix; two types with one name stop `Engine.build`.
- Execution: panics are contained, depth is bounded, sources stream as they arrive, a reader that leaves or a cancel stops every task and source; graphql-js 17.2.0 execution cases ported.
- Introspection: `__schema`, `__type` and `__typename` answer with the September 2026 schema, deprecations and `includeDeprecated` included; two fields may now default an argument of the same name.
- APQ evicts the least recently used query; trusted documents accept an APQ hash as an id and load from a manifest file (`Documents.manifest`); `CacheHints` turns `@cacheControl` hints into a `Cache-Control` value.
- Relay: connections follow the specification's algorithm; every connection has `totalCount`, computed only when selected; `client_mutation_id`; types listed in `node_field` are in the schema.
- Schema and SDL: type system rules with graphql-js 17 messages, SDL rules and extensions, `Sdl.print`, `Sdl.from_introspection` and `Sdl::INTROSPECTION_QUERY`; `@cacheControl` is defined when a schema uses it.
- Client: V2 and Legacy folding, `Client#subscribe`, deferred fragments that never read early, decode errors that name the path, `Testing.client`, and a docs page on Relay and Apollo network layers.
- HTTP: `Http.answer` serves GET and POST with `Accept` negotiation, V2 and Legacy multipart, Apollo multipart subscriptions and `Cache-Control`; `HTTPTransport` reads all three, with APQ, GET, headers, a timeout and a kept connection.
- Validate documents before execution with graphql-js 17.2.0 rules, including overlapping field merging, fragment cycles and introspection depth.
- Sockets and streams: GraphQL over WebSocket (`graphql-transport-ws` and `subscriptions-transport-ws`) and graphql-sse (distinct and single connection), with `WSTransport` and `SSETransport`; `PubSub` publish never blocks on a full subscriber.
- Execution: a `Source` can fail mid-way; failed streams are `items: null` in Legacy; failed fragments complete without waiting; introspection has its own depth floor and skips the root `authorize`; the remaining graphql-js 17.2.0 execution cases ported.
- HTTP extras: batches, multipart uploads, CORS, a CSRF guard and an optional GraphiQL page; WebSocket upgrades check `Origin`; operations per socket and a client's unread payloads are capped; queries prefer JSON over SSE.
- Codegen: `gqlgen client`, `server`, `sdl` and `manifest` write typed operations and server stubs from SDL, introspection JSON or a URL; open enums from any module and interfaces that implement interfaces now compile.
- Sockets: a reserved SSE stream counts stopped operations that are still running against its limit.
- `cql`: filter and order inputs from stored fields (`graphql_table`), GreenFairy operators with `_and`, `_or` and `_not`, custom filters, authorization on filtered and ordered fields, an in-memory adapter with keyset connections, and bound-argument SQL for Postgres, MySQL and SQLite behind a `Store` trait; no database dependency.
- Interop: Apollo Client, urql, Relay, graphql-ws, graphql-sse and graphql-http's server audit run against the server in CI; `multipart/mixed` with no format now answers Legacy, and `Sdl.print(incremental: true)` declares `@defer` and `@stream`.
- `CONFORMANCE.md` names a test or a reason for every specification item, with fixes for what the audit found; `gqlgen sdl --incremental`; `examples/blog` and `examples/custom_transport.iyi` (a transport over raw TCP).
- `cql`: one total order for IDs in memory, access checks on grouped aggregates (code-named columns use `by_column`), no cursor longer than the reader accepts, and `restrict` fills the column of a `tree.compare` condition.
- Cached and persisted documents are bounded by bytes; operation cost counts schema defaults for `first` and `last`, the dearest implementation of an interface field and the length of ID lists; `nodes` takes at most 1000 IDs.
- Codegen: introspection results with names that are not GraphQL Names, or interfaces that implement one another, are refused with an error instead of reaching generated source or overflowing the stack.
- Transport hardening: a GET on a reserved SSE stream runs queries only; queued SSE work is bounded by bytes and reservations expire; queued operations keep peer certificates; `PRIVATE` cache hints are `no-store` unless opted in; the WebSocket own-origin check compares the scheme (`public_origins` declares it); JSON bodies are bounded while read; SSE clients bound event size.
- HTTP statuses follow section 5.4 of GraphQL over HTTP, September 2026, with any media type: 400 for unparsable JSON and documents, 422 for a request that is not GraphQL, validation, operation selection and coercion failures. A caller that takes only multipart now reads why a request was refused instead of a 406. A result with both data and errors is 294; a single SSE connection refuses on the POST with the same statuses.
