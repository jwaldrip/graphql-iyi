# Types and fields

Import the DSL whole. It is a set of annotations for plain iyi types.

```iyi probes/doc.iyi
import graphql/dsl::*
import graphql/execution::{ID, Loader, Later, Call, Source}
import graphql/wire::{Context, GraphQLError, Hooks}
import graphql/relay::{Node, GlobalID, Connection, find_node, find_nodes}
```

## Objects

A class or a struct that a field answers, with members marked `@[Field]`. The type is named after it.

```iyi examples/typed/server.iyi
class Person
  @[Field]
  getter name : String

  def initialize(@name : String)
  end
end
```

`@[ObjectType]` is for what the class does not say, such as a description or another name:

```iyi probes/doc.iyi
@[ObjectType(name: "User", description: "A person")]
class User
  # ...
  @[Field(description: "Shown on posts")]
  getter nick_name : String?

  @[Field]
  getter role : Role

  def initialize(@key : String, @role : Role, @nick_name : String? = nil)
  end
```

- `@[Field]` on a getter exposes a stored value. `initialize` sets it, as in any class.
- `@[Field]` on a method exposes what it answers.
- It takes `name:`, `description:`, `deprecated:`, `complexity:` and `directives:`.
- Names go from `snake_case` to `camelCase`. `name:` overrides that.
- `@key` above has no `@[Field]`, so it never reaches the schema.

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

A method's parameters are the field's arguments. A default is a literal, a constant or a call on a type, and the schema shows it. `@[Arg]` before a parameter gives it a description or another name. Three names are special and never become plain arguments:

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

`Int32`, `Int64`, `Float64`, `Bool`, `String`, `ID`, `Time`, `UUID`, `Any`, enums, arrays of these, and any type of your own with something to expose. `Int64` is a scalar of its own, written as a decimal string, because GraphQL's `Int` has 32 bits. `Time` is `DateTime` and `Any` is `JSON`.

`Later(T)` is a value that arrives after the resolver returned. `Source(T)` is values over time, for a subscription or a streamed list.

## Enums

An iyi enum needs nothing. `PendingApproval` is `PENDING_APPROVAL`. `@[EnumType]` renames, describes and deprecates:

```iyi probes/main.iyi
@[EnumType(names: {"Admin" => "SUPERUSER"})]
enum Role
  Admin
  PendingApproval
end
```

## Interfaces

A trait marked `@[InterfaceType]`.

```iyi examples/typed/server.iyi
@[InterfaceType]
trait Titled
  @[Field]
  abstract def title : String
end
```

A class implements it with `impl`, and the schema says so. `Series` has a `title` of its own, so there is nothing to add:

```iyi examples/typed/server.iyi
impl Titled for Series
end
```

An interface that implements another says it twice, once for iyi and once for GraphQL:

```iyi probes/mm/user.iyi
@[InterfaceType(implements: [Named])]
trait Titled : Named
```

## Unions

A struct that wraps the value. A bare iyi union has no name to give GraphQL, so it does not compile.

```iyi examples/typed/server.iyi
@[UnionType(Film, Series)]
struct Found
  include GraphqlIyi::Dsl::Union
end
```

A resolver answers `Found.new(film)`. This is the library's only `include`: it writes `new` and `value`.

## Inputs

A class that a field takes as an argument. The arguments of `initialize` are its fields, in that order, and their defaults are the schema's.

```iyi examples/blog/schema.iyi
pub class NewPost
  getter title : String
  getter body : String

  def initialize(@title : String, @body : String)
  end
end
```

`@[InputType]` is for options:

```iyi probes/main.iyi
@[InputType(description: "what to post")]
class NewPost
  getter title : String
  getter role : Role
  getter nick : Maybe(String?)

  def initialize(@title : String, @nick : Maybe(String?), @role : Role = Role::Admin)
  end
end
```

`Maybe` tells a field that was left out from one that was null: `input.nick.given`. `@[InputType(one_of: true)]` takes exactly one of its fields, so each is written `@name : String? = nil`.

One class is never both an input and an output. Write one for each, even when their fields are the same.

## Scalars

Mark a type `@[ScalarType]`, and write `parse` and `serialize`:

```iyi probes/main.iyi
@[ScalarType(name: "Date", specified_by: "https://example.com/date")]
struct Day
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

A class method marked `@[Authorize]` answers an `Access` for one object and one context: `Access.all`, `Access.none`, or `Access.only` with field names. Reading any other field is a `FORBIDDEN` error at that field. The method's name is yours.

```iyi examples/blog/users.iyi
  # Only the user may read their own email.
  @[Authorize]
  def self.access(ctx : AppCtx, user : User?) : Access
    user && ctx.viewer == user.key ? Access.all : Access.only("id", "name", "posts")
  end
```

`user` is nil when a filter asks about the type and not about one object. Leave the parameter out if the rule does not need it.

A type has one such method, and nothing passes it on: not a parent class, not a trait, not an extension. Each of those is a compile error, so a guard you wrote is never one that does not run:

```text probes/bad/guard_parent.err
Probes::Bad::GuardParent::User is a Probes::Bad::GuardParent::Base, whose `@[Authorize]` does not cover it: write its own
```

## Types that name each other

iyi's imports form a DAG: if posts import users, users cannot import posts. Put both in one file, or add the field from the later module:

```iyi examples/blog/posts.iyi
# `on` is the user.
@[TypeExtension]
pub class UserPosts
  getter on : User

  def initialize(@on : User)
  end

  @[Field(description: "What this user wrote", complexity: 2)]
  def posts(ctx : AppCtx, page : Page) : Connection(Post)
```

`initialize` takes the object, and its type is the type that gets the fields. List the extension on any type the engine reaches:

```iyi examples/blog/schema.iyi
@[ObjectType(adds: [UserPosts, User, Post])]
pub class Query
  # `UserPosts` is reached by no field, so it is listed.
```

## The schema as text

`Sdl.print(engine.schema)` writes it. `sorted: true` orders it by name, which suits a file you commit. `incremental: true` also declares `@defer` and `@stream`, for a tool that knows only what the text declares.
