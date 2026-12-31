# Reference

`iyi doc` prints a module's public surface. This page is what you look up most.

## Modules

| Import | For |
|---|---|
| `graphql/dsl` | Macros, `Field`, `Arg`, `Maybe`, `Page`, `Access` |
| `graphql/engine` | `Engine.build` |
| `graphql/execution` | `ID`, `Call`, `Later`, `Loader`, `Source`, `Values`, `ObjectType` |
| `graphql/wire` | `Context`, `NoContext`, `GraphQLError`, `Hooks`, `Request`, `Payload`, `Service`, `Sink`, `UploadFile` |
| `graphql/relay` | `Node`, `GlobalID`, `Connection`, `Edge`, `PageInfo`, `node_field`, `expose`, `client_mutation_id` |
| `graphql/http`, `graphql/http/options` | `Http.answer`, `HTTPTransport`, `HTTPOptions` |
| `graphql/ws` | `Ws.upgrade`, `WSTransport`, `WSOptions` |
| `graphql/sse` | `Sse.answer`, `Sse::Streams`, `SSETransport`, `SSEStreamTransport` |
| `graphql/client` | `Client`, `Result` |
| `graphql/testing` | `Testing.run`, `Testing.client` |
| `graphql/pubsub` | `PubSub` |
| `graphql/documents` | `PersistedQueries`, `TrustedDocuments`, `Documents.manifest` |
| `graphql/cache` | `CacheHints`: `@cacheControl` hints become a `Cache-Control` header |
| `graphql/sdl` | `Sdl.print`, `Sdl.parse`, `Sdl.build`, `Sdl.from_introspection` |
| `graphql/validation/limits` | `Limits` |
| `graphql/cql` | `graphql_table`, `custom_filter`, `Filter`, `Order`, `list`, `connection`, `plan`. [graphql-cql-iyi](https://jwaldrip.github.io/graphql-cql-iyi/) is its database half |
| `graphql/codegen` | `Codegen.run_cli` |

## Macros

| Macro | Makes |
|---|---|
| `graphql_type` | An object type. `name`, `implements:`, `description:`, `adds:`, `directives:`, `sdl:` |
| `graphql_interface` | An interface from a trait with the supertrait `ObjectType` |
| `graphql_union A, B` | A union from a struct that wraps the value |
| `graphql_input` | An input object. `one_of: true` takes exactly one field |
| `graphql_scalar` | A scalar from a type with `parse` and `serialize` |
| `graphql_extend T` | More fields for a type from a module that imports it. `on` is the object |
| `field name : T` | A stored field. `description:`, `deprecated:`, `name:`, `complexity:`, `directives:`, `default_value:` |
| `authorize Ctx do` | Which fields a viewer may read |
| `node_field Ctx, A, B` | `node(id:)` and `nodes(ids:)` |
| `expose T, Ctx, name, id : ID` | One field that calls `T.find` |
| `client_mutation_id` | Relay's `clientMutationId`, in an input or a payload |

## Annotations

| Annotation | On |
|---|---|
| `@[Field]` | A method. `name:`, `description:`, `deprecated:`, `complexity:`, `directives:` |
| `@[Arg]` | A parameter. `name:`, `default_value:`, `description:`, `deprecated:`, `directives:` |
| `@[Values]` | An enum. `names:`, `descriptions:`, `deprecated:` |

## Limits

Given to `Engine.build(limits:)`. 0 is no limit, except for `introspection`.

| Name | Default | Counts |
|---|---|---|
| `max_tokens` | 15000 | Tokens in one document |
| `max_depth` | 32 | Nested fields on one path. Introspection may always go 32 deep |
| `max_fragment_depth` | 64 | Fragments inside one another on one path |
| `max_complexity` | 100000 | Each field's `complexity`, or 1, plus what is under it, times its `first` or `last` |
| `max_aliases` | 0 | Aliased fields |
| `introspection` | true | `false` refuses `__schema` and `__type` |

## HTTP options

| Name | Default | |
|---|---|---|
| `origins` | none | Other origins that may read answers |
| `credentials` | false | Whether they may send cookies |
| `require_preflight` | true | Refuse a POST a web page can send without asking |
| `max_batch` | 0 | Operations in a batch. 0 refuses batches |
| `max_body` | 1048576 | Bytes in a body |
| `max_uploads` | 0 | Files in a request. 0 refuses uploads |
| `max_upload_size` | 10485760 | Bytes in a file |
| `explorer` | false | Answer a browser with GraphiQL |
| `heartbeat_ms` | 5000 | How often a quiet stream is written to |

## WebSocket options

| Name | Default | |
|---|---|---|
| `init_timeout_ms` | 3000 | How long `connection_init` may take |
| `ping_ms` | 12000 | How often the server pings. 0 is never |
| `legacy` | true | Also speak `subscriptions-transport-ws` |
| `incremental` | V2 | The format deferred parts are sent in |
| `cors` | this origin | `HTTPOptions` whose `origins` and `credentials` are read |
| `max_operations` | 100 | Operations at once on one socket |

## gqlgen

Every command takes `--schema`, a file or a URL, and `--out`. [The typed client page](client.md) shows it in a project.

| Command | Writes |
|---|---|
| `client` | Typed operations, from `--documents`. Also takes `--header` for a schema behind a login |
| `server` | Resolver stubs for a schema |
| `manifest` | A JSON object of your operations by SHA-256, for `Documents.manifest` |
| `sdl` | The schema as SDL. `--incremental` declares `@defer` and `@stream` for Relay's compiler |

`--scalar Date=Day:app/day` says which iyi type a custom scalar is and the module that has it. `--check` writes nothing and fails when a file is out of date.
