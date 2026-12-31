# Types and fields

Import the DSL whole. It is made of macros and two annotations.

```iyi probes/doc.iyi
import graphql/dsl::*
import graphql/execution::{ObjectType, ID, Loader, Later, Call, Source, Values}
import graphql/wire::{Context, GraphQLError, Hooks}
import graphql/relay::{Node, GlobalID, Connection, node_field, expose}
```

## Objects

`graphql_type` marks a class or a struct. The type is named after it unless you give a name.

```iyi probes/doc.iyi
class User
  graphql_type "User", implements: [Node], description: "A person"
  authorize AppCtx do |ctx, user|
    ctx.admin ? Access.all : Access.only("id", "nickName")
  end
  field nick_name : String?, description: "Shown on posts"
  field role : Role
```

- `field` stores a value and exposes it.
- `@[Field]` on a method exposes what it answers. It takes `name:`, `description:`, `deprecated:`, `complexity:` and `directives:`.
- Names go from `snake_case` to `camelCase`. `name:` overrides that.

## Nullability

The return type says it, and nothing else does.

| iyi | GraphQL |
|---|---|
| `String` | `String!` |
| `String?` | `String` |
| `Array(Post)` | `[Post!]!` |
| `Post \| GraphQLError` | `Post!`, so an error travels up to the nearest nullable parent |
| `Post \| GraphQLError \| Nil` | `Post`, so an error leaves null here |

## Arguments

A method's parameters are the field's arguments. A default is an iyi literal, and the schema shows it. Three names are special and never become plain arguments:

- `ctx` is the request's context. Its class is checked.
- `info` is the `Call`: the field, its path, and `async`.
- `page` is a `Page`, which becomes `first`, `after`, `last` and `before`.

```iyi probes/doc.iyi
  @[Field(description: "Newest first", complexity: 5)]
  def posts(ctx : AppCtx, page : Page, role : Role? = nil) : Connection(Post)
    Connection(Post).of(ctx.posts_of(@key), page)
  end
```

## Values a field can answer

`Int32`, `Int64`, `Float64`, `Bool`, `String`, `ID`, `Time`, `UUID`, `Any`, enums, arrays of these, and any type you mark. `Int64` is a scalar of its own, written as a decimal string, because GraphQL's `Int` has 32 bits. `Time` is `DateTime` and `Any` is `JSON`.

`Later(T)` is a value that arrives after the resolver returned. `Source(T)` is values over time, for a subscription or a streamed list.

## Enums

An iyi enum needs nothing. `PendingApproval` is `PENDING_APPROVAL`. `@[Values]` renames, describes and deprecates:

```iyi probes/main.iyi
@[Values(names: {"Admin" => "SUPERUSER"})]
enum Role
  Admin
  PendingApproval
end
```

## Interfaces

A trait, with the supertrait `ObjectType`. A class lists it in `implements:` and has an `impl` for it.

```iyi examples/typed/server.iyi
trait Titled : ObjectType
  graphql_interface
  @[Field]
  abstract def title : String
end
```

## Unions

A struct that wraps the value. A bare iyi union has no name to give GraphQL, so it does not compile.

```iyi examples/typed/server.iyi
struct Found
  graphql_union Film, Series
end
```

A resolver answers `Found.new(film)`.

## Inputs

```iyi probes/main.iyi
class NewPost
  graphql_input description: "what to post"
  field title : String
  field role : Role = Role::Admin
  field nick : Maybe(String?)
end
```

`Maybe` tells a field that was left out from one that was null: `input.nick.given`. `graphql_input one_of: true` takes exactly one of its fields.

## Scalars

Write `parse` and `serialize`:

```iyi probes/main.iyi
struct Day
  graphql_scalar "Date", specified_by: "https://example.com/date"

  def initialize(@text : String)
  end

  def self.parse(v : Any) : Day | GraphQLError
    s = v.as_s?
    s && s.size == 10 ? Day.new(s) : GraphQLError.new("Expected a date.", "BAD_USER_INPUT")
  end

  def serialize : Any | GraphQLError
    Any.new(@text)
  end
end
```

## Errors

iyi has no exceptions, so a resolver returns an error. Any type that implements `Error` works, and `GraphQLError` also carries a code and extensions.

```iyi examples/blog/schema.iyi
  @[Field]
  def publish(ctx : AppCtx, input : NewPost) : Post | GraphQLError
    viewer = ctx.viewer
    return GraphQLError.new("Sign in to publish.", "UNAUTHENTICATED") if viewer.nil?
```

## Who may read what

`authorize` answers an `Access` for one object and one context: `Access.all`, `Access.none`, or `Access.only` with field names. Reading any other field is a `FORBIDDEN` error at that field.

```iyi examples/blog/users.iyi
  # Only the user may read their own email.
  authorize AppCtx do |ctx, user|
    user && ctx.viewer == user.key ? Access.all : Access.only("id", "name", "posts")
  end
```

`user` is nil when a filter asks about the type and not about one object.

## Types that name each other

iyi's imports form a DAG: if posts import users, users cannot import posts. Put both in one file, or add the field from the later module:

```iyi examples/blog/posts.iyi
# `on` is the user.
pub class UserPosts
  graphql_extend User

  @[Field(description: "What this user wrote", complexity: 2)]
  def posts(ctx : AppCtx, page : Page) : Connection(Post)
```

List the extension on any type the engine reaches:

```iyi examples/blog/schema.iyi
pub class Query
  # `UserPosts` is reached by no field, so it is listed.
  graphql_type adds: [UserPosts]
```

## The schema as text

`Sdl.print(engine.schema)` writes it. `sorted: true` orders it by name, which suits a file you commit. `incremental: true` also declares `@defer` and `@stream`, for a tool that knows only what the text declares.
