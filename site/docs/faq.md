# Questions

## Is it schema first or code first?

Code first. The classes are the schema and `Sdl.print` writes it out. If you already have SDL, `gqlgen server` writes the classes from it, with resolvers for you to fill in.

## Why is my field non-null?

Because its return type has no `?`. An error in the type does not change that: `Post | GraphQLError` is `Post!`. Write `Post | GraphQLError | Nil` for a field that can fail and leave the rest of the answer in place.

## Why does my union not compile?

GraphQL unions have names and iyi's do not. Mark a struct `@[UnionType(Film, Series)]`, include `GraphqlIyi::Dsl::Union` in it, and answer that. [How](schema.md#unions).

## When do I need an annotation on the class?

When you have an option to give it, such as a description or another name, or when it is an interface, a union or a scalar. Use decides the rest: a class that a field answers is an object type, and one that a field takes is an input type. [The list](reference.md#annotations-on-a-type).

## Can one class be both an input and an output?

No. GraphQL keeps the two apart, and so does `Engine.build`. Write a class for each.

## Does it work with Apollo, urql and Relay?

CI runs Apollo Client, urql and Relay against a server built from this library, at [these versions](transports.md#clients-that-run-against-it). Relay leaves its network layer to you, and [this page](relay-and-apollo.md) has one that reads deferred parts.

## Do I need a context?

No. `NoContext` is there for a server that has nobody to tell apart. You need one as soon as you want a loader, since loaders batch for one request.

## How do I read who is asking?

From the request, in the block you give `Http.answer`. The block may also answer a `Response`, such as a 401, and that is sent as it is.

```iyi examples/blog/main.iyi
        when "/graphql" then GraphqlIyi::Http.answer(engine, request) { |r| AppCtx.new(store, r.header("X-Viewer")) }
```

## Is GraphiQL included?

`HTTPOptions.new(explorer: true)` answers a browser with it. It is off by default.

## How does this relate to GreenFairy?

[GreenFairy](https://github.com/gigsmart/greenfairy) is Jason Waldrip's Elixir library for GraphQL, built on Absinthe. One type in code for each GraphQL type, field access by type, and filters from stored fields come from there. The code is new.

## What can I do with it?

It has the MIT license. Test fixtures ported from graphql-js keep that project's notice.
