# Reference

`iyi doc` prints a module's public surface. This page is what you look up most.

## Modules

| Import | For |
|---|---|
| `graphql/dsl` | The annotations, `Maybe`, `Page`, `Access`, `Union` |
| `graphql/engine` | `Engine.build` |
| `graphql/execution` | `ID`, `Call`, `Later`, `Loader`, `Source` |
| `graphql/wire` | `Context`, `NoContext`, `GraphQLError`, `Hooks`, `Request`, `Payload`, `Service`, `Sink`, `UploadFile` |
| `graphql/relay` | `Node`, `GlobalID`, `Connection`, `Edge`, `PageInfo`, `find_node`, `find_nodes` |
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
| `graphql/cql` | `Table`, `CustomFilter`, `Filter`, `Order`, `list`, `connection`, `plan`. [graphql-cql-iyi](https://jwaldrip.github.io/graphql-cql-iyi/) is its database half |
| `graphql/codegen` | `Codegen.run_cli` |

## Annotations on a type

Every one of these also takes `name:`, and the GraphQL kinds take `description:` and `directives:`. The options column has the rest.

| Annotation | On | Needed | Options |
|---|---|---|---|
| `@[ObjectType]` | A class or struct that a field answers | For options | `adds:`, `sdl:` |
| `@[InputType]` | A class or struct that a field takes | For options | `one_of: true` takes exactly one field |
| `@[EnumType]` | An enum | For options | `names:`, `descriptions:`, `deprecated:`, `value_directives:`, `open:` |
| `@[InterfaceType]` | A trait | Always | `implements:`, `adds:` |
| `@[UnionType(A, B)]` | A struct that includes `GraphqlIyi::Dsl::Union` | Always | No more |
| `@[ScalarType]` | A type with `self.parse` and `serialize` | Always | `specified_by:` |
| `@[DataType]` | A class a client reads a response into | Rarely | No more |

These two take none of them:

| Annotation | On |
|---|---|
| `@[TypeExtension]` | A class of more fields for a type it imports. `initialize` takes the object |
| `@[Table("users")]` | An object type whose stored fields make a filter and an order. `key:` is the field that tells rows apart, `id` unless you say. `columns:` renames by GraphQL name |

`@[DataType]` is for a class whose `initialize` takes an argument that is not one of its instance variables. Without the annotation, the client cannot tell that the class is data.

An enum's options are hashes by member, as in `names: {"Admin" => "SUPERUSER"}`. `open: true` reads a value the enum does not have as its member `Unknown`.

`adds:` lists types that no field reaches, and extensions. `sdl:` goes on a root, and holds the SDL of your own directives and of a `schema` definition.

## Annotations on a member

| Annotation | On |
|---|---|
| `@[Field]` | A getter or a method. `name:`, `description:`, `deprecated:`, `complexity:`, `directives:` |
| `@[Arg]` | A parameter of a method, or of an input's `initialize`. `name:`, `default_value:`, `description:`, `deprecated:`, `directives:` |
| `@[Authorize]` | One `def self.` method that answers an `Access`. It takes the context, and the object as `T?` if it asks for it |
| `@[CustomFilter("handle", String, ["eq"])]` | A `def self.` method of a `@[Table]` type: a filter of your own, its value's type and its operators |

Write options as literals. A constant of your module by its short name is [an iyi error](limits.md#what-iyi-does-not-allow-yet).

## Limits

Given to `Engine.build(limits:)`. 0 is no limit, except for `introspection`.

| Name | Default | Counts |
|---|---|---|
| `max_tokens` | 15000 | Tokens in one document |
| `max_depth` | 32 | Nested fields on one path. Introspection may always go 32 deep |
| `max_fragment_depth` | 64 | Fragments inside one another on one path |
| `max_complexity` | 100000 | Each field's `complexity`, or 1, plus what is under it, times its `first`, its `last` or the length of a list of IDs it takes. The schema's defaults count, and a field of an interface costs what its dearest type charges |
| `max_aliases` | 0 | Aliased fields |
| `introspection` | true | `false` refuses `__schema` and `__type` |

## HTTP options

| Name | Default | |
|---|---|---|
| `origins` | none | Other origins that may read answers |
| `credentials` | false | Whether they may send cookies |
| `require_preflight` | true | Refuse a POST a web page can send without asking |
| `max_batch` | 0 | Operations in a batch. 0 refuses batches |
| `max_body` | 1048576 | Bytes in a JSON body. More is 413. [It bounds memory only with `stream_bodies: true`](#bodies) |
| `max_uploads` | 0 | Files in a request. 0 refuses uploads |
| `max_upload_size` | 10485760 | Bytes in a file |
| `explorer` | false | Answer a browser with GraphiQL |
| `heartbeat_ms` | 5000 | How often a quiet stream is written to |
| `public_origins` | none | Where this server's own pages are served from, scheme and all. Only [the WebSocket check](transports.md#which-pages-may-open-a-socket) reads it |

### Bodies

`Server.serve` reads a whole body before your block runs, up to its own `max_body` of 64 MiB, unless you give it `stream_bodies: true`. With that, the library reads the body, and stops at the limit you set here.

If you cannot stream bodies, give `Server.serve` a lower `max_body:` too.

## WebSocket options

| Name | Default | |
|---|---|---|
| `init_timeout_ms` | 3000 | How long `connection_init` may take |
| `ping_ms` | 12000 | How often the server pings. 0 is never |
| `legacy` | true | Also speak `subscriptions-transport-ws` |
| `incremental` | V2 | The format deferred parts are sent in |
| `cors` | this origin | `HTTPOptions` whose `origins`, `credentials` and `public_origins` are read |
| `max_operations` | 100 | Operations at once on one socket |

## Event stream options

Given to `Sse::Streams.new`. Keep one for the process.

| Name | Default | |
|---|---|---|
| `capacity` | 10000 | Reserved streams. Past it, the oldest that nobody opened goes |
| `reservation_ms` | 60000 | How long a reserved stream may wait to be opened |
| `heartbeat_ms` | 12000 | How often a quiet stream is written to. 0 is never |
| `max_operations` | 100 | Operations at once on one stream. More is 429 |
| `max_body` | 1048576 | Bytes in one body. More is 413 |
| `max_stream` | 4194304 | Bytes that the requests of one stream's unfinished operations hold. More is 429 |
| `max_queued` | 67108864 | The same for every stream together. More is 503 |

`Sse.answer` takes `heartbeat_ms` and `max_body`, with the same defaults. On the client, `SSETransport.new` and `SSEStreamTransport.connect` take `max_event`, the most bytes one event may be: 16777216. [What happens past it](client.md#choose-a-transport).

## What is held in memory

| Cache | Entries | Bytes in all | Bytes in one |
|---|---|---|---|
| Parsed queries, in the engine | 1000 | 67108864 | 2097152 |
| `PersistedQueries` | `capacity`: 1000 | `max_bytes`: 16777216 | `max_entry`: 65536 |

The one used longest ago goes first. A query too large to be held still runs: the engine parses it every time, and a persisted one is sent again every time. The engine's sizes are fixed, and are an estimate that charges 128 bytes for each token a query could have.

## Cache hints

`CacheHints` turns `@cacheControl` directives into one `Cache-Control` header.

| The query selects | Header |
|---|---|
| Only fields with a `maxAge` | `max-age=60, public`, with the lowest of them |
| Any of those with `scope: PRIVATE` | `no-store` |
| A field with no `maxAge`, on itself or its type | None |

An answer with errors, or one sent in parts, gets no header either.

`CacheHints(...).new(engine, private_max_age: true)` sends `max-age=60, private` for the second row, and varies on `Authorization` and `Cookie`. Use it only if those two headers alone decide who is asking. Otherwise a browser may show the next person signed in what the last one saw.

## gqlgen

Every command takes `--schema`, a file or a URL, and `--out`. [The typed client page](client.md) shows it in a project.

| Command | Writes |
|---|---|
| `client` | Typed operations, from `--documents`. Also takes `--header` for a schema behind a login |
| `server` | Resolver stubs for a schema |
| `manifest` | A JSON object of your operations by SHA-256, for `Documents.manifest` |
| `sdl` | The schema as SDL. `--incremental` declares `@defer` and `@stream` for Relay's compiler |

`--scalar Date=Day:app/day` says which iyi type a custom scalar is and the module that has it. `--check` writes nothing and fails when a file is out of date.
