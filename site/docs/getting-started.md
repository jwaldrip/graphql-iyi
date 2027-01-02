# Getting started

## Install

v0.2.0 needs an [iyi](https://iyi.dev) release that has the macro method `as_written`, which the library reads your types with. iyi 0.22.0 does not have it. In a new directory:

```sh
iyi init films
iyi get github.com/jwaldrip/graphql-iyi@v0.2.0 --as graphql
```

If the compiler stops with `undefined macro method 'TypeNode#as_written'`, your iyi is too old for v0.2.0. Get `@v0.1.1` instead. It declares a schema with macros, and [the changelog](https://github.com/jwaldrip/graphql-iyi/blob/main/CHANGELOG.md#moving-from-011) has the two side by side.

`iyi init` writes `iyi.mod` and `films.iyi`. `--as graphql` is the name your files import the library by, so the DSL is `graphql/dsl` and the engine is `graphql/engine`. The namespace in code is `GraphqlIyi`.

## A server

Put this in `films.iyi`:

```iyi site/samples/quickstart.iyi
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

Run it, and ask it something from another terminal:

```sh
iyi run films.iyi
curl -s localhost:4000/graphql -H 'content-type: application/json' \
  -d '{"query":"{ films(first: 1) { title year } }"}'
```

```json site/recordings/quickstart.json
{"data":{"films":[{"title":"Contact","year":1997}]}}
```

## What you just wrote

- `Film` and `Query` are plain classes. Each is a GraphQL object type, named after the class, because a field answers it or it is a root, and it has members marked `@[Field]`. Nothing is inherited and nothing is included.
- `@[Field]` on `getter title : String` exposes a stored value, which `initialize` sets. `String` is `String!` in GraphQL, and `String?` is `String`.
- `@[Field]` on a method exposes what it answers. Its parameters are the field's arguments, and `first : Int32 = 10` has a default that the schema shows.
- `stream_bodies: true` leaves each body on the connection until the library reads it, so a body over [`max_body`](reference.md#http-options) is refused before the rest is read. Without it the server holds the whole body first, up to 64 MiB.
- The block given to `Http.answer` makes the context for one request: who is asking, and the loaders that batch for them. `NoContext` is for a server that needs neither.

## Ask it without a server

An engine answers in process too, which is how you test one:

```iyi site/samples/in_process.iyi
engine = GraphqlIyi::Engine.build(query: Query.new)
puts GraphqlIyi::Testing.run(engine, %({ hello(name: "ada") })).json
puts GraphqlIyi::Testing.run(engine, "{ helo }").json
```

```json site/recordings/in_process.out
{"data":{"hello":"hello, ada"}}
{"errors":[{"message":"Cannot query field \"helo\" on type \"Query\". Did you mean \"hello\"?","locations":[{"line":1,"column":3}],"extensions":{"code":"GRAPHQL_VALIDATION_FAILED"}}]}
```

## A larger example

[`examples/blog`](https://github.com/jwaldrip/graphql-iyi/tree/main/examples/blog) has users, posts, loaders, authorization, deferred fields, a mutation, a subscription over WebSocket and a generated client. Clone the repository and run it:

```sh
cd examples
iyi run blog/main.iyi -- check
```

```text examples/blog.out
query: Ada <ada@example.com> reads 2 of 2: Notes on the engine by Ada <ada@example.com> (posts: 1); Compilers by Grace <hidden> (posts: 1) [Not allowed to read email.]
loader: the authors of both posts were read in one batch
deferred state 1: Notes on the engine, readers ..., comments ...
deferred state 2: Notes on the engine, readers 42, comments ...
deferred state 3: Notes on the engine, readers 42, comments First. Read it twice.
mutation: published Shipping by Ada <ada@example.com> (posts: 2)
mutation: published Second thoughts by Ada <ada@example.com> (posts: 3)
event: Shipping by Ada
event: Second thoughts by Ada
custom transport: nobody reads 2 of 4: Notes on the engine by Ada <hidden> (posts: 3); Compilers by Grace <hidden> (posts: 1) [Not allowed to read email.]
BLOG OK
```
