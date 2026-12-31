# Conformance

Every item of the GraphQL September 2026 checklist this library was built against, with the
test that exercises it or the reason there is none. `conformance_test.iyi` reads this file and
fails when a named test does not exist, when an item is missing, or when a test file has fewer
cases than the count below.

A citation is `` `file` :: "test name" ``. Statuses: `yes` (implemented and tested), `partial`
(what is left out is in the note), `not supported` (with why), `used` and `not used` (for the
outside resources in section K).

Sources: GraphQL September 2026, GraphQL over HTTP September 2026, the Relay object
identification and cursor connection specifications, the defer and stream RFC with the v0.2
and `deferSpec=20220824` wire formats, graphql-transport-ws, graphql-sse and the multipart
request specification. Validation messages and most fixtures follow graphql-js 17.2.0.

## A. Core language and schema

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 1 | Source grammar, AST, locations, syntax errors | yes | `language_test.iyi` :: "kitchen sinks print as graphql-js prints them, and reparse to the same tree"; `language_test.iyi` :: "syntax errors read as graphql-js writes them"; `language_test.iyi` :: "every prefix and one-byte mutation of the kitchen sinks is answered" | |
| 2 | Schema types and wrappers | yes | `sdl_test.iyi` :: "definitions and extensions become one schema, roots named by convention"; `dsl_schema_test.iyi` :: "sdl: defines directives and the schema, and applied ones reach the exported SDL"; `dsl_schema_test.iyi` :: "@[Arg(name:)] names an argument, and default_value writes its default as GraphQL" | A code-first implementation cannot narrow a list (`[Post]` for an interface's `[Node]`): iyi generics are invariant. Generated stubs keep the interface's type and say so. |
| 3 | Type system and SDL validation | yes | `sdl_test.iyi` :: "the type system rules of graphql-js type/validation"; `sdl_test.iyi` :: "the SDL rules of graphql-js, with their locations"; `audit_test.iyi` :: "type rules: self-referencing directives, reserved names, built-in directive arguments"; `dsl_schema_test.iyi` :: "an applied directive that is undefined, misplaced or badly given is refused" | |
| 4 | Built-in and custom scalars, `@specifiedBy` | yes | `coercion_test.iyi` :: "JSON values against input types"; `audit_test.iyi` :: "a custom scalar takes a literal and a variable, serializes, and says where it is specified"; `audit_test.iyi` :: "a built-in scalar nothing names is not part of the schema" | As graphql-js, `Int` takes `1.0`. `ID` refuses a float. A custom scalar's one `parse` reads literals and variables alike. |
| 5 | Built-in directives | yes | `execution_test.iyi` :: "directives"; `sdl_test.iyi` :: "the SDL rules of graphql-js, with their locations"; `sdl_test.iyi` :: "defer and stream are declared when asked for, and the text parses back" | |
| 6 | Input coercion | yes | `coercion_test.iyi` :: "variable values of an operation"; `coercion_test.iyi` :: "argument values of a field"; `coercion_test.iyi` :: "every static error of a literal, each at its place"; `audit_test.iyi` :: "an ID takes no float, and may default to an ID" | |
| 7 | Output coercion | yes | `audit_test.iyi` :: "a result that is not of its type is an execution error"; `execution_test.iyi` :: "scalars, lists and loaders" | |

## B. Validation

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 8 | Executable definitions | yes | `validation/rules_test.iyi` :: "ExecutableDefinitions" | |
| 9 | Operation type existence | yes | `validation/rules_test.iyi` :: "KnownOperationTypes" | |
| 10 | Operation name uniqueness | yes | `validation/rules_test.iyi` :: "UniqueOperationNames" | |
| 11 | Lone anonymous operation | yes | `validation/rules_test.iyi` :: "LoneAnonymousOperation" | |
| 12 | Single root field | yes | `validation/rules_test.iyi` :: "SingleFieldSubscriptions" | |
| 13 | Field selections | yes | `validation/rules_test.iyi` :: "FieldsOnCorrectType" | |
| 14 | Field selection merging | yes | `validation/rules_test.iyi` :: "OverlappingFieldsCanBeMerged"; `validation/rules_test.iyi` :: "3000 repeats of one field" | |
| 15 | Leaf field selections | yes | `validation/rules_test.iyi` :: "ScalarLeafs" | |
| 16 | Argument names | yes | `validation/rules_test.iyi` :: "KnownArgumentNames" | |
| 17 | Argument uniqueness | yes | `validation/rules_test.iyi` :: "UniqueArgumentNames" | |
| 18 | Required arguments | yes | `validation/rules_test.iyi` :: "ProvidedRequiredArguments" | |
| 19 | Fragment name uniqueness | yes | `validation/rules_test.iyi` :: "UniqueFragmentNames" | |
| 20 | Fragment spread type existence | yes | `validation/rules_test.iyi` :: "KnownTypeNames" | |
| 21 | Fragments on composite types | yes | `validation/rules_test.iyi` :: "FragmentsOnCompositeTypes" | |
| 22 | Fragments must be used | yes | `validation/rules_test.iyi` :: "NoUnusedFragments" | |
| 23 | Fragment spread target defined | yes | `validation/rules_test.iyi` :: "KnownFragmentNames" | |
| 24 | No fragment cycles | yes | `validation/rules_test.iyi` :: "NoFragmentCycles"; `validation/rules_test.iyi` :: "a long spread chain answers errors" | |
| 25 | Fragment spread is possible | yes | `validation/rules_test.iyi` :: "PossibleFragmentSpreads" | As graphql-js, a spread of an interface nothing implements is refused. |
| 26 | Values of correct type | yes | `validation/rules_test.iyi` :: "ValuesOfCorrectType"; `audit_test.iyi` :: "a large literal is printed only as far as a message keeps it" | |
| 27 | Input object field names | yes | `validation/rules_test.iyi` :: "ValuesOfCorrectType" | |
| 28 | Input object field uniqueness | yes | `validation/rules_test.iyi` :: "UniqueInputFieldNames" | |
| 29 | Input object required fields | yes | `validation/rules_test.iyi` :: "ValuesOfCorrectType" | |
| 30 | Directives are defined | yes | `validation/rules_test.iyi` :: "KnownDirectives" | |
| 31 | Directives in valid locations | yes | `validation/rules_test.iyi` :: "misplaced directives" | |
| 32 | Directives unique per location | yes | `validation/rules_test.iyi` :: "UniqueDirectivesPerLocation" | |
| 33 | Variable uniqueness | yes | `validation/rules_test.iyi` :: "UniqueVariableNames" | |
| 34 | Variables are input types | yes | `validation/rules_test.iyi` :: "VariablesAreInputTypes" | |
| 35 | All variable uses defined | yes | `validation/rules_test.iyi` :: "NoUndefinedVariables" | |
| 36 | All variables used | yes | `validation/rules_test.iyi` :: "NoUnusedVariables" | |
| 37 | All variable usages allowed | yes | `validation/rules_test.iyi` :: "VariablesInAllowedPosition" | As graphql-js, a nullable variable with a default is refused in a OneOf field. |

## C. Execution, errors, responses

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 38 | Request processing order, operation selection | yes | `execution_test.iyi` :: "an operation is chosen by name, and every way of failing to is told"; `execution_test.iyi` :: "a subscription with variables of the wrong type answers errors only" | |
| 39 | Field collection and execution | yes | `execution_test.iyi` :: "executor"; `execution_test.iyi` :: "mutations"; `execution_test.iyi` :: "abstract"; `audit_test.iyi` :: "a directive argument given as null through a variable is refused" | A null directive argument is a request error, where graphql-js makes it a field error. Resolvers of one operation run in document order; `Later` overlaps their waiting. |
| 40 | Value completion | yes | `execution_test.iyi` :: "lists"; `execution_test.iyi` :: "union-interface" | |
| 41 | Null propagation | yes | `execution_test.iyi` :: "nonnull" | |
| 42 | Response shape | yes | `execution_test.iyi` :: "a panic ends the request with an error and keeps its text from the client"; `encoding_test.iyi` :: "an error keeps its path, locations and extensions" | |
| 43 | Omitted versus null, ordering | yes | `audit_test.iyi` :: "keys follow first selection through fragments, skipped absent and null kept" | |

## D. Introspection

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 44 | `__typename`, `__schema`, `__type` | yes | `introspection_test.iyi` :: "graphql-js introspection cases" | |
| 45 | September 2026 introspection fields | yes | `introspection_test.iyi` :: "the introspection schema is graphql-js's" | |
| 46 | Defaults, ordering, `includeDeprecated` | yes | `introspection_test.iyi` :: "graphql-js introspection cases"; `introspection_test.iyi` :: "introspection read back by Sdl.from_introspection prints as the engine's schema" | |

## E. Incremental delivery

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 47 | `@defer` and `@stream`, their rules | yes | `validation/rules_test.iyi` :: "DeferStreamDirectiveLabel"; `validation/rules_test.iyi` :: "DeferStreamDirectiveOnRootField"; `validation/rules_test.iyi` :: "DeferStreamDirectiveOnValidOperations"; `validation/rules_test.iyi` :: "StreamDirectiveOnListField"; `audit_test.iyi` :: "@defer on a mutation's root is refused through any spread" | A label is unique in the whole document, as graphql-js. |
| 48 | Execution semantics | yes | `execution_test.iyi` :: "defer"; `execution_test.iyi` :: "stream"; `execution_test.iyi` :: "every stream ends" | |
| 49 | Format v0.2 | yes | `encoding_test.iyi` :: "plain, deferred and overlapping fragments fold to the Off document"; `audit_test.iyi` :: "V2 keeps the extensions of incremental and completed entries" | |
| 50 | Format `deferSpec=20220824` | yes | `execution_test.iyi` :: "legacy defer"; `execution_test.iyi` :: "legacy stream"; `audit_test.iyi` :: "a Legacy stream sent twice is folded once, in process and off the wire" | |
| 51 | Negotiation | yes | `http_test.iyi` :: "Accept chooses the content type by quality, then by the order of section 7.2"; `http_test.iyi` :: "multipart/mixed with no format named is answered in the legacy one" | Bare `multipart/mixed` is answered in the `deferSpec=20220824` shape, with no parameter on the content type: urql sends it and reads that shape. v0.2 is sent to a caller that asks for `incrementalSpec=v0.2`. |
| 52 | Multipart framing | yes | `http_test.iyi` :: "multipart framing carries V2 and Legacy payloads"; `http_test.iyi` :: "the first part arrives before the deferred field is computed" | |

## F. Relay

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 53 | Global object identification | yes | `relay_test.iyi` :: "node fetches any listed type by its id"; `relay_test.iyi` :: "nodes answers one entry per id, in order, with null where there is none"; `audit_test.iyi` :: "a global ID keeps a key that is not ASCII whole" | |
| 54 | Cursor connections | yes | `relay_test.iyi` :: "EdgesToReturn 2 then 3: last slices what first kept"; `relay_test.iyi` :: "ApplyCursorsToEdges 3: before is looked for among the edges after left"; `relay_test.iyi` :: "the connection and edge types are Relay's" | Every step of the algorithm has a case in `relay_test.iyi`. |
| 55 | Relay mutations | yes | `relay_test.iyi` :: "client_mutation_id goes in with the input and comes back with the payload"; `execution_test.iyi` :: "mutations" | |

## G. GraphQL over HTTP

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 56 | GET and POST parsing, GET mutations | yes | `http_test.iyi` :: "a request is read from POST and GET, and refused when it is neither"; `http_test.iyi` :: "a GET that is not a query is refused before anything streams"; `audit_net_test.iyi` :: "an empty operationName is one left out" | A subscription over GET is refused too. |
| 57 | Content negotiation and status | partial | `http_test.iyi` :: "section 5.4: an invalid document is 422, whichever media type is asked for"; `http_test.iyi` :: "section 5.4: an operation that cannot be determined is 422"; `http_test.iyi` :: "section 5.4: uncoercible variables are 422 (graphql-http 86EE asks 400)"; `http_test.iyi` :: "section 5.4: data with errors is 294, in the media type asked for"; `http_test.iyi` :: "the transport and the typed client take 294 for success"; `http_test.iyi` :: "section 5.4: a refusal has the status of its cause"; `http_test.iyi` :: "graphql-http 556A SHOULD use 400 status code on document parsing failure when accepting application/graphql-response+json"; `http_test.iyi` :: "graphql-http MAY audits"; `http_test.iyi` :: "a request is read from POST and GET, and refused when it is neither"; `http_test.iyi` :: "section 5.1: a caller that ranks application/json over the response type keeps it on an error"; `http_test.iyi` :: "a caller that takes only multipart reads why it was refused"; `http_test.iyi` :: "Accept chooses the content type by quality, then by the order of section 7.2"; `http_test.iyi` :: "the transport sends a hash first when persisted, and the query when asked for it" | Section 5.4: 400 for text that is not JSON and a document that does not parse; 422 for JSON that is not a GraphQL request, validation, operation selection and variable coercion failures; 405, 406, 413, 415 for the request itself; 403 and 500 for a refusal and a server failure; 200 with data and 294 with data and errors (a multipart or event stream has sent 200 before anything runs). The status does not depend on the media type: a caller that names only `application/json` gets that type on a 2xx and `application/graphql-response+json` otherwise (5.1). One departure: an unknown persisted query is answered 200 to a caller that does not name the response type, as that protocol's older clients expect. graphql-http 572B, FDE2, 7B9B (200 with `application/json`) and 86EE (400 for coercion) ask for statuses this edition does not. |
| 58 | CORS, CSRF, caching, persisted documents, batching | yes | `http/guard_test.iyi` :: "a cross-origin simple POST that would run a mutation is refused, and nothing runs"; `http/guard_test.iyi` :: "a preflight gives leave to a listed origin only"; `documents_test.iyi` :: "only the manifest's documents run, by id or by APQ hash, and its text wins"; `http_test.iyi` :: "a batch answers each operation in order, with its own context"; `http_test.iyi` :: "a cache policy becomes Cache-Control and never reaches the body" | |

## H. graphql-transport-ws

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 59 | Initialisation and close codes | yes | `ws_test.iyi` :: "close 4408: connection_init does not come in time"; `ws_test.iyi` :: "close 4429: a second connection_init"; `ws_test.iyi` :: "close 4403: the context is refused" | |
| 60 | Operation messages | yes | `ws_test.iyi` :: "connection_init, ping, pong, subscribe, next, complete and error"; `ws_test.iyi` :: "close 4401: subscribe before connection_ack"; `ws_test.iyi` :: "close 4409: an id in use" | |
| 61 | Ping, pong, invalid messages | yes | `ws_test.iyi` :: "an acknowledged socket is pinged, and the older protocol kept alive"; `ws_test.iyi` :: "close 4400: a message that is not one of the protocol's"; `audit_net_test.iyi` :: "a socket client closes on a message that is not the protocol's" | The older `graphql-ws` protocol is spoken too. |

## I. GraphQL over SSE

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 62 | Distinct connections | yes | `sse_test.iyi` :: "a distinct connection is next events, then an empty complete"; `audit_net_test.iyi` :: "a distinct client takes a complete event that has no data" | |
| 63 | Single connection | yes | `sse_test.iyi` :: "a reserved stream: PUT, GET, POST, DELETE"; `sse_test.iyi` :: "single connection: a client runs many operations on one stream, and stops one"; `audit_net_test.iyi` :: "a single connection refuses on the POST what GraphQL over HTTP refuses" | A request GraphQL over HTTP refuses is refused on the POST with its section 5.4 status (422 for validation), as PROTOCOL.md says; only results are accepted with 202 and streamed. graphql-sse's own server answers 400, from before that edition. |

## J. Multipart uploads

| # | Item | Status | Tests | Note |
|---|---|---|---|---|
| 64 | Request format | yes | `http/upload_test.iyi` :: "a file takes the place of the null the map names, bytes unchanged"; `http/upload_test.iyi` :: "a batch of operations uploads by the index of each"; `audit_net_test.iyi` :: "a typed client's file goes up as a multipart request" | Only the HTTP client transport carries files. |
| 65 | Upload safety | yes | `http/upload_test.iyi` :: "too many files are refused, and a file over the limit is 413"; `http/upload_test.iyi` :: "uploads are off by default, and a form needs a header that makes a browser ask" | Files are read into memory; the size limit is the guard. |

## K. Conformance resources

| # | Resource | Status | Tests | Note |
|---|---|---|---|---|
| 66 | graphql-js cases | used | `execution_test.iyi` :: "executor"; `validation/rules_test.iyi` :: "validates queries" | v17.2.0 fixtures under `fixtures/`, each directory with its notice. Cases left out are in `fixtures/execution/SKIPPED.md` and `fixtures/validation/skipped.json`. |
| 67 | graphql-cats | not used | | Older than this edition; graphql-js covers the same ground. |
| 68 | graphql-http audits | used | `http_test.iyi` :: "graphql-http 2C94 MUST accept POST requests" | Ported by hand here, and run unchanged by the `interop` CI job against `interop/server.iyi`. |
| 69 | graphql-ws tests | not used | | `ws_test.iyi` is written from the protocol; the `interop` CI job drives the server with the graphql-ws client. |
| 70 | graphql-tla | not used | | A separate project, not normative text. |
| 71 | Coverage tracking | used | `conformance_test.iyi` :: "every checklist item names tests that exist, or says why not" | This file. |

## Counts

`iyi test` runs every file below and prints `N passed, 0 failed`, N being the number of files.
Each file holds at least this many named cases.

| File | Cases |
|---|---|
| `ast_test.iyi` | 1 |
| `audit_net_test.iyi` | 6 |
| `audit_test.iyi` | 13 |
| `cache_test.iyi` | 8 |
| `client_test.iyi` | 16 |
| `codegen_test.iyi` | 11 |
| `coercion_test.iyi` | 8 |
| `conformance_test.iyi` | 2 |
| `cql/sql_test.iyi` | 17 |
| `cql_test.iyi` | 9 |
| `documents_test.iyi` | 8 |
| `dsl_interface_test.iyi` | 1 |
| `dsl_open_enum_test.iyi` | 1 |
| `dsl_schema_test.iyi` | 4 |
| `dsl_test.iyi` | 14 |
| `encoding_test.iyi` | 10 |
| `execution_test.iyi` | 34 |
| `http/explorer_test.iyi` | 3 |
| `http/guard_test.iyi` | 6 |
| `http/upload_test.iyi` | 6 |
| `http_test.iyi` | 65 |
| `introspection_test.iyi` | 4 |
| `language_test.iyi` | 20 |
| `pubsub_test.iyi` | 3 |
| `relay_test.iyi` | 32 |
| `schema_test.iyi` | 2 |
| `sdl_test.iyi` | 14 |
| `sse_test.iyi` | 11 |
| `validation/limits_test.iyi` | 12 |
| `validation/rules_test.iyi` | 40 |
| `ws_test.iyi` | 22 |
