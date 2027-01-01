<p align="center">
  <a href="https://jwaldrip.github.io/graphql-iyi/"><img src="site/assets/img/card.png" width="100%" alt="graphql-iyi. Your classes are the schema. Bands run from each part of a class to its line in the GraphQL type Post."></a>
</p>

A GraphQL server and client library for [iyi](https://iyi.dev). Mark a getter or a method with `@[Field]` and the compiler reads the GraphQL type from its class. The engine answers over HTTP, WebSocket and server-sent events, sends deferred fields as they are ready, and `gqlgen` writes the typed client.

[Documentation](https://jwaldrip.github.io/graphql-iyi/docs/getting-started.html) · [Recipes](https://jwaldrip.github.io/graphql-iyi/docs/recipes.html) · [Reference](https://jwaldrip.github.io/graphql-iyi/docs/reference.html) · [Conformance](CONFORMANCE.md)

## See it

A resolver that takes its time, from [`examples/blog`](examples/blog):

```crystal examples/blog/posts.iyi
@[Field(description: "Slower: ask with @defer")]
def comments(info : Call) : Later(Array(String))
  info.async do
    sleep(400)
    ["First.", "Read it twice."]
  end
end
```

A query that does not wait for it:

```graphql examples/blog/ops.graphql
query Article($id: ID!) {
  post(id: $id) {
    title
    ... @defer(label: "readers") {
      readers
    }
    ... @defer(label: "comments") {
      comments
    }
  }
}
```

What the generated client sees, as one response grows:

```text examples/blog.out
deferred state 1: Notes on the engine, readers ..., comments ...
deferred state 2: Notes on the engine, readers 42, comments ...
deferred state 3: Notes on the engine, readers 42, comments First. Read it twice.
```

<img src="site/assets/img/defer.svg" width="100%" alt="The same response on a time line: the title at 0 ms, 42 readers at 100 ms, and the comments at 400 ms.">

## Install

v0.2.0 needs an iyi release that has the macro method `as_written`. **iyi 0.22.0 does not have it**, and stops with `undefined macro method 'TypeNode#as_written'`. Where your `iyi.mod` is:

```sh
iyi get github.com/jwaldrip/graphql-iyi@v0.2.0 --as graphql
```

On iyi 0.22.0, get `@v0.1.1`. It declares a schema with macros instead, and the [changelog](CHANGELOG.md#moving-from-011) has the two side by side.

## Quickstart

This is a whole server:

```crystal site/samples/quickstart.iyi
import std/http
import std/http::{Server}
import std/socket::{IyiSocket}
import graphql/dsl::*
import graphql/engine
import graphql/http
import graphql/wire::{NoContext}

class Film
  @[Field]
  getter title : String

  @[Field]
  getter year : Int32?

  def initialize(@title : String, @year : Int32? = nil)
  end
end

class Query
  @[Field(description: "Films, newest last")]
  def films(first : Int32 = 10) : Array(Film)
    [Film.new("Contact", 1997), Film.new("Arrival", 2016)][0, first]
  end
end

engine = GraphqlIyi::Engine.build(query: Query.new)

puts "http://localhost:4000/graphql"
Server.serve(IyiSocket.listen("127.0.0.1", 4000), stream_bodies: true) do |request|
  GraphqlIyi::Http.answer(engine, request) { |r| NoContext.new }
end
```

```sh
curl -s localhost:4000/graphql -H 'content-type: application/json' \
  -d '{"query":"{ films(first: 1) { title year } }"}'
```

```json site/recordings/quickstart.json
{"data":{"films":[{"title":"Contact","year":1997}]}}
```

`stream_bodies: true` is what lets `max_body` stop a large body before it is in memory.

`Film` and `Query` are plain classes. A class is the kind its use makes it: one that a field answers is an object type, and one that a field takes is an input type, read by its `initialize`. An annotation such as `@[ObjectType(description: "...")]` is there for options.

`String` is `String!` in the schema and `String?` is `String`. Return `Char` from a field, or a class with nothing marked `@[Field]`, and the program does not build: the compiler names the field and the fix.

## What is in it

- **The September 2026 specification**: parsing, validation, coercion, execution and introspection, with cases ported from graphql-js 17.2.0. [Every item and its test](CONFORMANCE.md).
- **`@defer` and `@stream`** in both formats clients read.
- **Relay**: global IDs, connections and mutation IDs.
- **HTTP, WebSocket and server-sent events**, a server and a client side of each, behind one trait you can [implement yourself](https://jwaldrip.github.io/graphql-iyi/docs/transports.html#one-of-your-own).
- **Loaders, field access by viewer, subscriptions, uploads, persisted and trusted queries, and limits** on depth and cost that are on by default.
- **`gqlgen`**: typed clients, server stubs and manifests from a schema.
- **Filters and orderings** from a type's stored fields, in memory or as SQL. [graphql-cql-iyi](https://github.com/jwaldrip/graphql-cql-iyi) runs them on Postgres, MySQL and SQLite.

CI runs Apollo Client, urql, Relay, graphql-ws and graphql-sse, and the graphql-http server audit, against a server built from this library. Four of the audit's checks ask for the older statuses, and are expected to fail. [Which versions, and what is checked](https://jwaldrip.github.io/graphql-iyi/docs/transports.html#clients-that-run-against-it).

## What it does not do

- No Apollo Federation, and no client-controlled nullability.
- The typed client has no normalized cache.
- Resolvers in one operation overlap their waiting, not their CPU work.
- A panic in a plain resolver loses that whole operation.
- There are no database drivers here. They are in [graphql-cql-iyi](https://github.com/jwaldrip/graphql-cql-iyi).
- HTTP statuses are those of GraphQL over HTTP, September 2026: 422 for a query that does not validate, 294 for data with errors beside it. Tools written before that edition may expect 200 or 400.
- Types that refer to each other share a file, or use a `@[TypeExtension]`, because iyi's imports form a DAG.

[All of the limits](https://jwaldrip.github.io/graphql-iyi/docs/limits.html).

## Work on it

```sh
iyi test                       # every *_test.iyi
iyi fmt --check .
cd examples && iyi run path.iyi
node site/build.mjs            # the website, and a check of every sample here
```

By [Jason Waldrip](https://jasonwaldrip.com), after his Elixir library [GreenFairy](https://github.com/gigsmart/greenfairy). [MIT license](LICENSE). Fixtures ported from graphql-js keep that project's notice.
