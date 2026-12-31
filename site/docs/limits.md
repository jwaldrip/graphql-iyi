# Limits

[CONFORMANCE.md](https://github.com/jwaldrip/graphql-iyi/blob/main/CONFORMANCE.md) lists the September 2026 checklist this library was built against, item by item, with the test for each or the reason there is none. This page is what will matter to you first.

## Not implemented, on purpose

- **Apollo Federation.** It is a gateway protocol.
- **Client-controlled nullability** (`field!`, `field?`). It has no settled syntax in the September 2026 edition, and is a syntax error here.
- **A client cache.** The typed client has no normalized cache.
- **Subscriptions over GET.** They are refused.

## Where it differs

- **Statuses that older tools do not expect.** The server sends [the statuses of GraphQL over HTTP, September 2026](transports.md#statuses), whatever media type was asked for. Four checks of the graphql-http audit ask for the 200 or 400 that came before, and CI expects those four to fail. graphql-sse's own server answers 400 where a single connection here answers 422.
- **An unknown persisted query** is answered 200 to a caller that does not name `application/graphql-response+json`, because that protocol's older clients wait for it there. The specification's status is 422.
- **A null directive argument** given through a variable is a request error. graphql-js makes it a field error.
- **An interface's list cannot be narrowed.** iyi's generics are invariant, so where an interface says `[Node]` an implementation cannot say `[Post]`.

## Running

- **Resolvers in one operation are concurrent, not parallel.** `info.async` overlaps their waiting, not their CPU work. Operations and connections do run on several threads.
- **A panic in a plain resolver loses that whole operation.** iyi has no exceptions to catch for each field. A panic inside `info.async` makes only that field null.
- **Do not turn the depth limits off for strangers.** An operation uses stack for every level it nests, and without `max_depth` and `max_fragment_depth` a deep enough one ends the process. The defaults are safe.
- **Integers past 64 bits in JSON variables arrive rounded,** because iyi's JSON reads them as floats. Send them as strings.
- **Uploads are read into memory.** The size limit is the guard.

## What iyi does not allow yet

- **`import graphql::{...}`** does not work on iyi 0.22.0. Import the modules: `graphql/dsl`, `graphql/engine`.
- **One module for each type** is impossible when types refer to each other. `graphql_extend` is [the way round it](schema.md#types-that-name-each-other).
- **`gqlgen` has no install command.** Keep [a small program](client.md#add-gqlgen-to-a-project) in your project.
- **There are no database drivers here.** iyi downloads every requirement in a repository's one `iyi.mod`, so code that needs a driver is in a package of its own. `graphql/cql` writes the SQL, and [graphql-cql-iyi](https://jwaldrip.github.io/graphql-cql-iyi/) runs it.
- **`iyi mod reach` shows sockets** for the whole package, even to a program that only runs an engine in process.

## What the compiler does not check

`Engine`, `Schema`, `Document` and `Prepared` are marked safe to share between threads by claim, in modules marked `@[Unsafe]`. The compiler checks that your root classes may be shared. It does not check that this library never writes to a schema after it is built.

## Clients

The versions CI runs are on [the transports page](transports.md#clients-that-run-against-it). Apollo Client 3 is not tested.
