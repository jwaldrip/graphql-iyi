# Typed client

`gqlgen` reads a schema and your operations, checks one against the other, and writes a struct for each operation and each shape it returns.

## Add gqlgen to a project

iyi has no command that installs a program from a package, so a project keeps a small one of its own, `tools/gqlgen.iyi`:

```iyi examples/tools/gqlgen.iyi
module tools/gqlgen

import graphql/codegen

exit(GraphqlIyi::Codegen.run_cli(Program.args))
```

## Write an operation

```graphql examples/typed/films.graphql
query Films($first: Int, $tagline: Boolean!) {
  films(first: $first) {
    ...FilmCard
    ... @defer(label: "more") {
      tagline @include(if: $tagline)
    }
  }
  search(text: "s") {
    ... on Film {
      title
    }
    ... on Series {
      title
      seasons
    }
  }
}
```

## Generate

`--schema` takes SDL, introspection JSON, or the URL of a running server.

```sh
iyi run tools/gqlgen.iyi -- client \
  --schema typed/schema.graphql --documents 'typed/*.graphql' --out typed/gen
```

Commit what it writes. The same command with `--check` writes nothing and fails when the files are out of date, which is a CI step.

## Use it

One operation, one struct. `run` answers the finished response, `each` every state of it, and `subscribe` every event.

```iyi examples/typed.iyi
added = AddFilmMutation.new(NewFilm.new("Primer")).run(client)
if made = added.data
  card = made.add_film.film_card
  puts "added: #{card.title} (#{card.genre}) by #{card.director.name}"
end

PremiereSubscription.new.subscribe(client) do |result|
  if event = result.data
    puts "premiere: #{event.premiere.title}"
  end
  true
end
```

```text examples/typed.out
added: Primer (Drama) by nobody
premiere: Solaris
premiere: Moon
```

- A fragment is a type of its own, `FilmCard`, wherever it is spread.
- A union is a `case` over the types you selected, and `Other` for a type the server added since.
- `result.errors` holds the errors. `result.data` may be there beside them.
- Answer `false` from a block to stop reading. The server stops the work.

## Deferred fragments

A labelled `@defer` is a nilable property. It is nil until every field in it has arrived.

```iyi examples/blog/main.iyi
  ArticleQuery.new(ID.new("p1")).each(client) do |result|
    states += 1
    check(result.errors.empty?, "the deferred query failed")
    if (data = result.data) && (post = data.post)
      readers = post.readers
      comments = post.comments
```

## Choose a transport

`Client.new` takes any `Service`.

```iyi examples/blog/main.iyi
    http = Client.new(HTTPTransport.new(url + "/graphql", {"X-Viewer" => "ada"}))
```

| Transport | For |
|---|---|
| `HTTPTransport` | Queries, mutations, deferred responses, multipart subscriptions, uploads |
| `WSTransport.connect` | Many operations on one `graphql-transport-ws` socket |
| `SSETransport` | One event stream for each operation |
| `SSEStreamTransport` | One reserved event stream for all of them |
| `Testing.client(engine)` | An engine in this process, with no network |

`HTTPTransport` takes `persisted: true` to send queries as hashes and `use_get: true` to send them by GET. It is for one thread.

The two event stream clients hold at most `max_event` bytes of one event, 16777216 unless you say otherwise. A longer one ends an `SSETransport` operation with a `BAD_RESPONSE` error, and closes an `SSEStreamTransport`'s stream.

There is no normalized cache.
