# Recipes

## Read many rows in one batch

Put a `Loader` on the context. Every key asked for before the engine runs out of other work goes to your block in one call, and each key is read once per request.

```iyi examples/blog/app_ctx.iyi
  def initialize(@store : Store, @viewer : String?)
    @users = loader_of(@store)
  end

  # A `def` of its own, so the block captures the store and nothing else.
  private def loader_of(store : Store) : Loader(String, UserRow)
    Loader(String, UserRow).new { |keys| store.users(keys) }
  end
```

The resolver answers a `Later`, which `map` turns into the type the field needs:

```iyi examples/blog/posts.iyi
  # Every author asked for in one request is read in one batch.
  @[Field]
  def author(ctx : AppCtx) : Later(User?)
    ctx.users.load(@author).map { |row| row ? User.new(row) : nil }
  end
```

## Page a list

Take a `Page` and answer a `Connection`. `Connection.of` does Relay's slicing over an array.

```iyi examples/blog/schema.iyi
  @[Field]
  def posts(ctx : AppCtx, page : Page) : Connection(Post)
    all = ctx.store.posts.map { |row| Post.new(row) }
    Connection(Post).of(all, page)
  end
```

For rows a database has already cut, make a `Connection` from its edges and `PageInfo`. Give it a block for `totalCount` and the block runs only when a query selects that field.

## Fetch any object by its ID

Relay asks for `node(id:)`. A type implements `Node` and writes `find`:

```iyi examples/blog/posts.iyi
  def self.find(key : String, ctx : AppCtx) : Post?
    row = ctx.store.post(key)
    row ? Post.new(row) : nil
  end
end

impl Node for Post
  @[Field]
  def id : ID
    GlobalID.new("Post", @key).to_id
  end
end
```

Then the root has the two fields, each one call:

```iyi examples/blog/schema.iyi
  @[Field(description: "Fetches an object by its global ID.")]
  def node(ctx : AppCtx, id : ID) : Node | GraphQLError | Nil
    find_node(id, ctx, User, Post)
  end

  @[Field(description: "Fetches objects by their global IDs, null where there is none.")]
  def nodes(ctx : AppCtx, ids : Array(ID)) : Array(Node | GraphQLError | Nil) | GraphQLError
    find_nodes(ids, ctx, User, Post)
  end
```

`node` can answer a type that no other field does, so the root also lists them: `@[ObjectType(adds: [User, Post])]`. `nodes` takes at most 1000 IDs.

A field that looks one up by your own key calls `find` itself:

```iyi examples/blog/schema.iyi
  @[Field]
  def user(ctx : AppCtx, id : ID) : User | GraphQLError | Nil
    User.find(id.to_s, ctx)
  end
```

## Echo a client's mutation ID

Relay's `clientMutationId` is an argument and a getter like any other. The input takes it:

```iyi interop/server.iyi
  def initialize(@client_mutation_id : String?, @title : String, @topic : String = "posts")
  end
```

The payload has it as a field, and the resolver passes it across:

```iyi interop/server.iyi
class AddPostPayload
  @[Field]
  getter client_mutation_id : String?

  @[Field]
  getter post : Post

  def initialize(@client_mutation_id : String?, @post : Post)
  end
end
```

## Make a slow field deferrable

Do the waiting inside `info.async`. A query that puts `@defer` on the field gets the rest of the answer first. A query that does not waits for it, and no longer than its slowest field, since the waits overlap.

```iyi examples/blog/posts.iyi
  @[Field(description: "Slower: ask with @defer")]
  def comments(info : Call) : Later(Array(String))
    info.async do
      sleep(400)
      ["First.", "Read it twice."]
    end
  end
```

A caller that cannot read parts gets one whole answer.

## Send events

`PubSub` fans events out by topic in one process. The subscription field answers what `subscribe` gives it.

```iyi interop/server.iyi
  @[Field]
  def post_added(topic : String = "posts") : Source(PostAdded)
    @bus.subscribe(topic)
  end
```

```iyi interop/server.iyi
  def add_post(input : AddPostInput) : AddPostPayload
    @bus.publish(input.topic, PostAdded.new(input.title))
    AddPostPayload.new(input.client_mutation_id, Post.new("6", input.title))
  end
```

`publish` never waits. A subscriber that falls 64 events behind is dropped, and `PubSub(T).new(capacity)` changes that. Events cross threads, so their type must be `Share`: a struct of strings is.

## Accept files

A parameter of type `UploadFile` is the `Upload` scalar. Uploads are off until you say how many a request may carry.

```iyi interop/server.iyi
  @[Field]
  def upload(file : UploadFile) : Upload
    Upload.new(file)
  end
```

```iyi interop/server.iyi
OPTIONS = HTTPOptions.new(max_uploads: 5, max_batch: 10, heartbeat_ms: HEARTBEAT_MS)
```

## Filter and order a list

`@[Table]` makes a filter input and an order input from a type's stored fields, the getters marked `@[Field]`. Neither may name a field the viewer cannot read.

```iyi site/samples/filters.iyi
@[Table("films", key: "title")]
class Film
  @[Field]
  getter title : String

  @[Field]
  getter year : Int32

  def initialize(@title : String, @year : Int32)
  end
end

FILMS = {"Solaris" => 1972, "Stalker" => 1979, "Contact" => 1997, "Arrival" => 2016}

class Query
  @[Field]
  def films(info : Call, page : Page, where : Filter(Film)? = nil, order_by : Array(Order(Film))? = nil) : Connection(Film) | GraphQLError
    films = FILMS.map { |title, year| Film.new(title, year) }
    connection(films, info, page, where, order_by)
  end
end
```

```graphql site/samples/filters.iyi
  films(first: 2, where: {year: {gt: 1975}}, orderBy: [{year: DESC}]) {
    totalCount
    nodes { title year }
  }
```

```json site/recordings/filters.out
{"data":{"films":{"totalCount":3,"nodes":[{"title":"Arrival","year":2016},{"title":"Contact","year":1997}]}}}
```

A filter of your own is a class method. It gets the operator and the values, and answers conditions on stored fields:

```iyi cql_test.iyi
  # Either name; `email` is hidden from all but admins.
  @[CustomFilter("handle", String, ["eq", "starts_with"])]
  def self.by_handle(op : Op, values : Array(Datum)) : Where
    either = [compare("nickName", op, values), compare("email", op, values)] of Where
    any_of(either)
  end
```

`list` and `connection` answer from an array. `plan` answers the same query as SQL with bound arguments, for Postgres, MySQL or SQLite. A database package builds each row through the type's `initialize`. [graphql-cql-iyi](https://jwaldrip.github.io/graphql-cql-iyi/) runs it on each of them, and adds relationships and aggregates that load in batches. A package of your own can implement the `Store` trait instead.

## Send a query as its hash

`PersistedQueries` wraps the engine and speaks Apollo's automatic persisted queries. It is a `Service`, so it goes where the engine went.

```iyi interop/server.iyi
  service = PersistedQueries(typeof(engine)).new(engine)
```

It holds 1000 queries or 16 MiB of them, whichever comes first. [Both are yours to set](reference.md#what-is-held-in-memory).

## Run only the queries you shipped

`gqlgen manifest` writes your operations to a JSON file and `Documents.manifest` reads it. `TrustedDocuments` refuses anything else.

```iyi probes/layers.iyi
trusted = TrustedDocuments(typeof(apq)).new(apq, {"q1" => "{ hi }"})
```

## Bound what a query may cost

Limits are checked before any resolver runs. They are on by default, and [the reference](reference.md#limits) has each one.

```iyi probes/doc.iyi
engine = GraphqlIyi::Engine.build(query: Query.new, subscription: Subscription.new(PubSub(PostAdded).new), limits: Limits.new(max_depth: 12, max_complexity: 1000))
```

## Let another origin in

```iyi probes/doc.iyi
OPTIONS = HTTPOptions.new(origins: ["https://app.example"])
```

Give the same options to `Http.answer`, and to `Ws.upgrade` as `WSOptions.new(cors: OPTIONS)`. With none, a socket opens only for [a page of this server's own](transports.md#which-pages-may-open-a-socket). A web page can send some POST requests without asking first, and those are refused unless they carry a header that makes the browser ask.

## Put it on the internet

A proxy ends TLS in front of this server, and its pages are at `https://films.example`:

```iyi site/samples/public.iyi
OPTIONS = HTTPOptions.new(public_origins: ["https://films.example"], max_body: 65536)
SOCKETS = WSOptions.new(cors: OPTIONS)

engine = GraphqlIyi::Engine.build(query: Query.new)
service = CacheHints(typeof(engine)).new(engine)
streams = Streams.new(max_body: 65536, max_queued: 16777216)

Server.serve(IyiSocket.listen("127.0.0.1", 4000), stream_bodies: true) do |request|
  case request.path
  when "/graphql" then GraphqlIyi::Http.answer(service, request, OPTIONS) { |r| NoContext.new }
  when "/ws"      then GraphqlIyi::Ws.upgrade(service, request, SOCKETS) { |r, init| NoContext.new }
  when "/sse"     then streams.answer(service, request) { |r| NoContext.new }
  else                 Response.new(404, "")
  end
end
```

`motto` has `@cacheControl(maxAge: 60)`, and `seat` adds `scope: PRIVATE`. This is what it says to two queries, to sockets from three origins, and to a body over the limit:

```text site/recordings/public.txt
{ motto }: 200 max-age=60, public
{ seat }: 200 no-store
https://films.example: 101
http://films.example: 403
http://localhost:4000: 403
70000 bytes: 413
```

## Watch every field

A context's `hooks` are called around the request, each field, each error and each payload. An instance belongs to one request, so it may hold state.

```iyi probes/doc.iyi
impl Context for AppCtx
  def hooks : Array(Hooks)
    [Trace.new] of Hooks
  end
end

class Trace
end

impl Hooks for Trace
end
```

Implement the ones you want: `on_request`, `on_validated`, `before_field`, `after_field`, `on_error`, `on_payload`.

## Test without a network

`Testing.run` answers a document. `Testing.client` runs typed operations, and its block makes a fresh context for each.

```iyi examples/typed.iyi
client = GraphqlIyi::Testing.client(engine) { NoContext.new }
```
