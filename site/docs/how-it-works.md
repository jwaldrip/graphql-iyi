# How it works

## While it compiles

`graphql_type` and its siblings are macros. They read a class's fields, methods, parameters and return types, and write the code that describes them and calls them. Nothing is looked up by name while the server runs.

That is why a mistake is a compile error. CI builds this program and checks that it fails:

```iyi probes/bad/implements.iyi
class User
  graphql_type implements: [Named]

  @[Field]
  def name : String
    "ada"
  end
end
```

```text probes/bad/implements.err
says `implements: [Named]` and does not implement it: add `impl Named for User`
```

## When the engine is built

`Engine.build` starts at the roots and follows return types, arguments, `implements:` and `adds:` to every type it can reach. It checks the result against the type system's rules, and stops the program if two types have one name.

The engine is generic in your root classes, so the compiler also checks that they may be shared between threads. A `Query` that holds a plain `Hash` is refused where you serve it.

## When a request arrives

1. The transport reads a `Request`, and your block makes its context.
2. The document is parsed and validated. The result is kept, for up to 1000 texts, and used again.
3. Variables are coerced, and every error in them is reported together.
4. Limits are checked. Nothing of yours has run yet.
5. Resolvers run in document order. One that answers a `Later` is set aside while the others go on.
6. When nothing else can move, each loader runs once with every key it was given.
7. The answer goes to the transport, in one part or several.

## In parts

A deferred fragment runs with everything else but does not hold the first part back. This is a recorded response to a query that defers `readers` and `comments`:

```json site/recordings/defer.txt
{"data":{"post":{"title":"Notes on the engine"}},"pending":[{"id":"0","path":["post"]},{"id":"1","path":["post"]}],"hasNext":true}
```

```json site/recordings/defer.txt
{"incremental":[{"id":"0","data":{"readers":42}}],"completed":[{"id":"0"}],"hasNext":true}
```

```json site/recordings/defer.txt
{"incremental":[{"id":"1","data":{"comments":["First.","Read it twice."]}}],"completed":[{"id":"1"}],"hasNext":false}
```

Clients read two formats and [the server writes both](transports.md#deferred-parts). When the reader leaves, the engine stops every task and closes every source the request had open.

## One seam

`Service` is the trait everything meets at: a request in, payloads out through a sink. The engine is a `Service`. So is every client transport, and so is a layer such as `PersistedQueries`, which holds another one. That is how one typed client runs against a remote server or an engine in the same process.

## Where things live

| Module | What is in it |
|---|---|
| `graphql/dsl` | The macros you write types with |
| `graphql/engine` | `Engine.build` |
| `graphql/execution` | The executor, `Later`, `Loader`, `Source`, `Call`, `ID` |
| `graphql/wire` | `Service`, `Request`, `Payload`, `Context`, `GraphQLError` |
| `graphql/http`, `graphql/ws`, `graphql/sse` | A server side and a client side for each transport |
| `graphql/client`, `graphql/codegen` | The typed client and `gqlgen` |
