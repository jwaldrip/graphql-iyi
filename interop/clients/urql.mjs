import assert from "node:assert/strict";
import { Client, fetchExchange, gql, subscriptionExchange } from "@urql/core";
import { persistedExchange } from "@urql/exchange-persisted";
import { createClient } from "graphql-ws";
import { onEnd, pipe, subscribe } from "wonka";
import { TITLES, UNKNOWN_FIELD, listening, recording, suite, version } from "../lib.mjs";

// urql sends a query as a GET by default, which the server's CSRF guard takes only with one of
// its preflight headers.
const PREFLIGHT = { "GraphQL-Require-Preflight": "1" };

const ADD_POST = gql`
  mutation AddPost($input: AddPostInput!) {
    addPost(input: $input) {
      clientMutationId
      post {
        id
        title
      }
    }
  }
`;

const COUNTDOWN = gql`
  subscription Countdown {
    countdown(from: 2)
  }
`;

const POST_ADDED = gql`
  subscription PostAdded($topic: String!) {
    postAdded(topic: $topic) {
      title
    }
  }
`;

export default function urql({ http, ws }) {
  const s = suite(`urql ${version("@urql/core")} (exchange-persisted ${version("@urql/exchange-persisted")})`);
  const make = (options = {}) =>
    new Client({
      url: http,
      exchanges: [fetchExchange],
      fetchSubscriptions: true,
      fetchOptions: { headers: PREFLIGHT },
      ...options,
    });

  // Every result of one operation, until the one that says nothing follows.
  const results = (source) =>
    new Promise((resolve) => {
      const seen = [];
      const { unsubscribe } = pipe(
        source,
        subscribe((result) => {
          seen.push(result);
          if (!result.hasNext) {
            setTimeout(unsubscribe);
            resolve(seen);
          }
        }),
      );
    });

  const subscriptions = async (client, topic) => {
    const counted = [];
    await new Promise((resolve, reject) => {
      pipe(
        client.subscription(COUNTDOWN, {}),
        onEnd(resolve),
        subscribe((result) => {
          if (result.error) reject(result.error);
          // The result that closes a stream repeats the last data.
          else if (result.hasNext) counted.push(result.data.countdown);
        }),
      );
    });
    assert.deepEqual(counted, [2, 1, 0]);

    let subscription;
    const event = new Promise((resolve, reject) => {
      subscription = pipe(
        client.subscription(POST_ADDED, { topic }),
        subscribe((result) => (result.error ? reject(result.error) : resolve(result.data))),
      );
    });
    await listening(http, topic, 1);
    await client.mutation(ADD_POST, { input: { title: "Zeta", topic } }).toPromise();
    assert.equal((await event).postAdded.title, "Zeta");
    subscription.unsubscribe();
    await listening(http, topic, 0);
  };

  s.check("query with variables and headers, over GET", async () => {
    const wire = recording();
    const client = make({ fetch: wire.fetch, fetchOptions: { headers: { ...PREFLIGHT, Authorization: "urql" } } });
    const { data, error } = await client
      .query(gql`query Hello($name: String!) { hello(name: $name) viewer }`, { name: "urql" })
      .toPromise();
    assert.equal(error, undefined);
    assert.deepEqual(data, { hello: "hello, urql", viewer: "urql" });
    assert.equal(wire.sent[0].method, "GET");
  });

  s.check("query over POST", async () => {
    const { data, error } = await make({ preferGetMethod: false, fetchOptions: {} })
      .query(gql`{ hello }`, {})
      .toPromise();
    assert.equal(error, undefined);
    assert.equal(data.hello, "hello, world");
  });

  s.check("mutation", async () => {
    const { data, error } = await make()
      .mutation(ADD_POST, { input: { title: "Zeta", clientMutationId: "u1" } })
      .toPromise();
    assert.equal(error, undefined);
    assert.equal(data.addPost.clientMutationId, "u1");
    assert.equal(data.addPost.post.title, "Zeta");
  });

  s.check("request error", async () => {
    const { error } = await make().query(gql`{ helo }`, {}).toPromise();
    assert.equal(error.graphQLErrors[0].message, UNKNOWN_FIELD);
  });

  s.check("field error beside data", async () => {
    const { data, error } = await make().query(gql`{ maybeFail hello }`, {}).toPromise();
    assert.equal(data.maybeFail, null);
    assert.equal(data.hello, "hello, world");
    assert.deepEqual(error.graphQLErrors[0].path, ["maybeFail"]);
    assert.equal(error.graphQLErrors[0].extensions.code, "BROKEN");
  });

  s.check("@defer", async () => {
    const seen = await results(make().query(gql`query Deferred { hello ... @defer { slow } }`, {}));
    assert.equal(seen[0].hasNext, true);
    assert.equal(seen[0].data.slow, undefined);
    assert.equal(seen.at(-1).data.slow, "slow done");
    assert.equal(seen.at(-1).data.hello, "hello, world");
    assert.equal(seen.at(-1).error, undefined);
  });

  s.check("@stream with @defer inside", async () => {
    const seen = await results(
      make().query(gql`query Streamed { recent @stream(initialCount: 1) { title ... @defer { summary } } }`, {}),
    );
    assert.ok(seen.length > 1, "the list arrived in one piece");
    assert.equal(seen[0].data.recent.length, 1);
    assert.deepEqual(
      seen.at(-1).data.recent,
      TITLES.map((title) => ({ __typename: "Post", title, summary: `About ${title}` })),
    );
    assert.equal(seen.at(-1).error, undefined);
  });

  s.check("subscriptions over server-sent events", () => subscriptions(make(), "urql-sse"));

  s.check("subscriptions over graphql-ws", async () => {
    const socket = createClient({ url: ws, retryAttempts: 0 });
    try {
      const forward = subscriptionExchange({
        forwardSubscription: (request) => ({
          subscribe: (sink) => ({ unsubscribe: socket.subscribe({ ...request, query: request.query || "" }, sink) }),
        }),
      });
      await subscriptions(make({ exchanges: [forward, fetchExchange], fetchSubscriptions: false }), "urql-ws");
    } finally {
      await socket.dispose();
    }
  });

  s.check("automatic persisted queries", async () => {
    for (const preferGetForPersistedQueries of [false, true]) {
      const wire = recording();
      const client = make({
        fetch: wire.fetch,
        preferGetMethod: false,
        exchanges: [persistedExchange({ preferGetForPersistedQueries }), fetchExchange],
      });
      const name = preferGetForPersistedQueries ? "urqlGet" : "urqlPost";
      const query = gql`query Persisted${preferGetForPersistedQueries ? "Get" : "Post"} { hello(name: "${name}") }`;
      for (const requestPolicy of ["network-only", "network-only"]) {
        const { data, error } = await client.query(query, {}, { requestPolicy }).toPromise();
        assert.equal(error, undefined);
        assert.equal(data.hello, `hello, ${name}`);
      }
      assert.equal(wire.sent.length, 3, "a miss, the text with its hash, then the hash alone");
      const last = wire.sent[2];
      assert.equal(last.method, preferGetForPersistedQueries ? "GET" : "POST");
      if (preferGetForPersistedQueries) assert.equal(last.url.searchParams.get("query"), null);
      else assert.equal(last.body.query, undefined);
    }
  });

  s.check("file uploads", async () => {
    const text = "urql\r\n---\r\nupload\r\n";
    const file = (name) => new File([text], name, { type: "text/plain" });
    const client = make();
    const one = await client
      .mutation(gql`mutation Upload($file: Upload!) { upload(file: $file) { filename contentType size text } }`, {
        file: file("one.txt"),
      })
      .toPromise();
    assert.equal(one.error, undefined);
    assert.deepEqual(one.data.upload, {
      __typename: "UploadedFile",
      filename: "one.txt",
      contentType: "text/plain",
      size: text.length,
      text,
    });
    const many = await client
      .mutation(gql`mutation UploadMany($files: [Upload!]!) { uploadMany(files: $files) { filename text } }`, {
        files: [file("two.txt"), file("three.txt")],
      })
      .toPromise();
    assert.equal(many.error, undefined);
    assert.deepEqual(many.data.uploadMany.map((f) => [f.filename, f.text]), [["two.txt", text], ["three.txt", text]]);
  });

  return s;
}
