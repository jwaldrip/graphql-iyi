# Relay and Apollo network layers

The server implements both incremental delivery formats in use and picks one from the request's
`Accept` header:

| `Accept` | Format |
|---|---|
| `multipart/mixed;incrementalSpec=v0.2` | V2, as graphql-js 17 writes it |
| `multipart/mixed;deferSpec=20220824` | Legacy, as Apollo Router writes it |
| `multipart/mixed` alone | Legacy: urql sends this |

CI runs the Apollo Client 4 and Relay code on this page against a server built from this
library (`interop/`), with Apollo Client 4.3.12 and relay-runtime 21.0.1. Apollo Client 3 is not
tested.

## Apollo Client

Apollo Client 4 asks you to name the format. It adds the matching `Accept` header itself.

```ts
import { ApolloClient, HttpLink, InMemoryCache } from "@apollo/client";
import { GraphQL17Alpha9Handler } from "@apollo/client/incremental";

export const client = new ApolloClient({
  cache: new InMemoryCache(),
  link: new HttpLink({ uri: "/graphql" }),
  // V2. Needs Apollo Client 4.1 or later; before that, use Defer20220824Handler.
  incrementalHandler: new GraphQL17Alpha9Handler(),
});
```

Apollo Client 3 reads Legacy and needs no configuration.

For subscriptions over HTTP, `HttpLink` asks for `subscriptionSpec=1.0` itself.

## Relay

Relay's compiler knows only the directives the schema file declares, so export it with
`Sdl.print(engine.schema, incremental: true)` or `gqlgen sdl --schema ... --incremental`, which
declare `@defer` and `@stream`.

Relay leaves the network to the application, so `@defer` and `@stream` work only if the network
function reads the response and hands Relay one `{label, path, data}` for each deferred fragment or
streamed item. The function below asks for Legacy, which sends each deferred fragment whole, the
way released Relay applies it. Relay's compiler writes the labels and the server sends them back.

```ts
import { Environment, Network, Observable, RecordSource, Store } from "relay-runtime";
import type { FetchFunction, GraphQLResponse } from "relay-runtime";

// The server's boundary is "-".
const DELIMITER = "\r\n---";

// Each JSON object of a response, multipart or not, as it arrives.
async function* parts(response: Response): AsyncGenerator<any> {
  if (!response.headers.get("content-type")?.startsWith("multipart/mixed")) {
    yield await response.json();
    return;
  }
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buffer += value;
    let end: number;
    while ((end = buffer.indexOf(DELIMITER)) !== -1) {
      const part = buffer.slice(0, end);
      buffer = buffer.slice(end + DELIMITER.length);
      const body = part.indexOf("\r\n\r\n");
      if (body !== -1) yield JSON.parse(part.slice(body + 4));
    }
    if (done) return;
  }
}

// One Legacy payload as the responses Relay applies. `is_final` tells Relay that nothing follows.
function forRelay(result: any): any[] {
  const out: any[] = [];
  const withErrors = (response: any, errors: unknown) =>
    errors ? { ...response, errors } : response;

  if ("data" in result || "errors" in result) {
    out.push(withErrors({ data: result.data, extensions: result.extensions }, result.errors));
  }
  for (const entry of result.incremental ?? []) {
    const { label, path, data, items, errors } = entry;
    if (items) {
      // The path ends with the index of the first item in this part.
      const parent = path.slice(0, -1);
      const first = path[path.length - 1];
      items.forEach((item: unknown, i: number) => {
        const response = { label, path: [...parent, first + i], data: item };
        out.push(withErrors(response, i === 0 ? errors : undefined));
      });
    } else if (data) {
      out.push(withErrors({ label, path, data }, errors));
    } else {
      // A failed fragment. Relay has no place for it, so it stays missing.
      console.error(`${label} at ${path.join(".")} failed`, errors);
    }
  }
  if (result.hasNext !== true) {
    const last = out.pop();
    out.push(
      last
        ? { ...last, extensions: { ...last.extensions, is_final: true } }
        // The closing {"hasNext": false}: Relay skips a null data that only has extensions.
        : { data: null, extensions: { is_final: true } },
    );
  }
  return out;
}

const fetchQuery: FetchFunction = (request, variables) =>
  Observable.create<GraphQLResponse>((sink) => {
    const abort = new AbortController();
    (async () => {
      const response = await fetch("/graphql", {
        method: "POST",
        signal: abort.signal,
        headers: {
          "content-type": "application/json",
          accept: "multipart/mixed;deferSpec=20220824, application/json",
        },
        body: JSON.stringify({ query: request.text, operationName: request.name, variables }),
      });
      for await (const result of parts(response)) {
        const responses = forRelay(result);
        if (responses.length > 0) sink.next(responses);
      }
      sink.complete();
    })().catch((error) => sink.error(error));
    return () => abort.abort();
  });

export const environment = new Environment({
  network: Network.create(fetchQuery),
  store: new Store(new RecordSource()),
});
```

Relay's compiler prints `@stream(initialCount:)`, which is the argument the server takes.

Relay's main branch reads V2 without this mapping (`RelayIncrementalDeliveryConverter`, not in
relay-runtime 21.0.1). With a release that has it, ask for `incrementalSpec=v0.2` and pass each
object from `parts` to `sink.next` unchanged.

For subscriptions, give `Network.create` a second function that uses
[graphql-ws](https://github.com/enisdenjo/graphql-ws), as Relay's documentation shows.
