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
- **`max_body` does not bound memory on its own.** `Server.serve` reads a whole body first, up to 64 MiB, unless it has `stream_bodies: true`. [Give it that](reference.md#bodies).
- **`nodes` takes at most 1000 IDs.** More is a `BAD_USER_INPUT` error, and the length of the list counts toward the query's cost.
- **Large queries are not cached.** One whose [estimated size](reference.md#what-is-held-in-memory) is over 2 MiB is parsed each time, and a persisted one over 64 KiB is sent each time.
- **A page on plain `http` cannot open a WebSocket** except on this machine, until you name it in [`public_origins`](transports.md#which-pages-may-open-a-socket). The library cannot tell whether a request came over TLS.

## What iyi does not allow yet

- **`import graphql::{...}`** finds nothing, because iyi 0.22.0 could not import the root of a package with a hyphen in its name. Import the modules: `graphql/dsl`, `graphql/engine`.
- **iyi 0.22.0 cannot build v0.2.0.** It has no macro method `as_written`, and [the release that does](getting-started.md#install) is the first that can.
- **One module for each type** is impossible when types refer to each other. A `@[TypeExtension]` is [the way round it](schema.md#types-that-name-each-other).
- **A default cannot call a method of yours by its bare name.** `n : Int32 = few` is refused. Write a literal, a constant, or a call on a type.
- **An annotation does not see your module's constants.** `@[Field(description: TEXT)]` stops with `undefined constant TEXT`. Write the literal, or the full name of a `pub` constant.
- **A default of your own scalar has no GraphQL literal.** Write the one the schema should show: `@[Arg(default_value: "...")]`.
- **A subclass with fields of its own must be `pub`** when its parent is in another module. The library cannot name it otherwise.
- **A subclass with no fields of its own is answered as its parent.** Write `Sub.new.as(Base)`. A bare `Sub.new` is refused, because `Sub` has nothing to expose.
- **`gqlgen` has no install command.** Keep [a small program](client.md#add-gqlgen-to-a-project) in your project.
- **There are no database drivers here.** iyi downloads every requirement in a repository's one `iyi.mod`, so code that needs a driver is in a package of its own. `graphql/cql` writes the SQL, and [graphql-cql-iyi](https://jwaldrip.github.io/graphql-cql-iyi/) runs it.
- **`iyi mod reach` shows sockets** for the whole package, even to a program that only runs an engine in process.

## What the compiler does not check

`Engine`, `Schema`, `Document` and `Prepared` are marked safe to share between threads by claim, in modules marked `@[Unsafe]`. The compiler checks that your root classes may be shared. It does not check that this library never writes to a schema after it is built.

## Clients

The versions CI runs are on [the transports page](transports.md#clients-that-run-against-it). Apollo Client 3 is not tested.
