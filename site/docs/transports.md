# Transports

One server can answer on all of them:

```iyi interop/server.iyi
  Server.serve(IyiSocket.listen("127.0.0.1", port)) do |request|
    case request.path
    when "/graphql" then GraphqlIyi::Http.answer(service, request, OPTIONS) { |r| AppCtx.from(r) }
    when "/ws"      then GraphqlIyi::Ws.upgrade(service, request) { |r, init| AppCtx.init(init) }
    when "/sse"     then streams.answer(service, request) { |r| AppCtx.from(r) }
    else                 Response.new(404, "")
    end
  end
```

## HTTP

`Http.answer` takes a query by GET or POST, a batch, a multipart upload, or a CORS preflight. It answers the way `Accept` asks: `application/graphql-response+json`, `application/json`, `multipart/mixed` or `text/event-stream`. Batches and uploads are off until [you allow them](reference.md#http-options).

A subscription over HTTP is Apollo's multipart protocol or an event stream. A mutation or a subscription by GET is refused.

## Statuses

They follow section 5.4 of GraphQL over HTTP, September 2026, and do not depend on the media type.

| Status | When |
|---|---|
| 200 | There is data and no error |
| 294 | There is data with errors beside it |
| 400 | The body is not JSON, or the document does not parse |
| 403 | The request was refused as `UNAUTHENTICATED` or `FORBIDDEN` |
| 405, 406, 413, 415 | The method, `Accept`, size or type of the request is wrong |
| 422 | The JSON is not a GraphQL request, or it fails validation, operation selection or variable coercion |
| 500 | The server failed |

A multipart answer or an event stream has sent 200 before anything runs. A single event stream connection refuses on the POST with these statuses, and accepts with 202.

## Deferred parts

| `Accept` | What is sent |
|---|---|
| `multipart/mixed;incrementalSpec=v0.2` | The format graphql-js 17 writes |
| `multipart/mixed;deferSpec=20220824` | The older format, as Apollo Router writes it |
| `multipart/mixed` | The older format, which urql asks for this way |
| `application/json` | One whole answer |

## WebSocket

`Ws.upgrade` speaks `graphql-transport-ws`, and the older `subscriptions-transport-ws` unless you turn it off. The block sees `connection_init`'s payload. It runs once to admit the socket, where answering a `GraphQLError` closes it with 4403, and again for each operation, so that each has its own loaders.

A browser sends cookies with a socket from any page. The `Origin` is therefore checked first, against `WSOptions`' `cors`.

## Server-sent events

`Sse.answer` gives each operation its own event stream. `Sse::Streams` also takes a reserved stream that carries many. Keep one `Streams` for the process.

## Clients that run against it

CI starts a server built from this library and drives it with released packages.

| Client | Version | What is checked |
|---|---|---|
| Apollo Client | {{npm:@apollo/client}} | Queries, mutations, pages, errors, both deferred formats, multipart subscriptions |
| urql | {{npm:@urql/core}} | Queries, mutations, errors, `@defer`, persisted queries, uploads |
| Relay | {{npm:relay-runtime}} | The [network layer on this site](relay-and-apollo.md) and its compiler |
| graphql-ws | {{npm:graphql-ws}} | Queries, mutations, `connection_init` payloads, subscriptions |
| graphql-sse | {{npm:graphql-sse}} | Both connection modes |
| graphql-http | {{npm:graphql-http}} | Its server audit: every MUST and SHOULD but four that ask for older [statuses](#statuses) |

## One of your own

A transport needs no permission from the library. On the server it is a loop that builds a `Request`, calls the service, and writes what the sink is given:

```iyi examples/custom_transport.iyi
      if request.is_a?(Request)
        request.context = context.call
        service.call(request, BlockSink.new(->(p : Payload) { socket.send(p.to_any.to_json + "\n").is_a?(Int32) }))
      end
```

On the client it is an `impl Service`. `examples/custom_transport.iyi` is both, as newline-delimited JSON over TCP, and the blog example runs the typed client over it:

```iyi examples/blog/main.iyi
    custom = Client.new(Lines.new(lines.local_port))
```
