import assert from "node:assert/strict";
import { createClient } from "graphql-ws";
import { UNKNOWN_FIELD, listening, suite, version } from "../lib.mjs";

const ADD_POST = "mutation($input: AddPostInput!) { addPost(input: $input) { clientMutationId post { title } } }";
const POST_ADDED = "subscription($topic: String!) { postAdded(topic: $topic) { title } }";

export default function graphqlWs({ http, ws }) {
  const s = suite(`graphql-ws ${version("graphql-ws")}`);

  const using = async (options, body) => {
    const client = createClient({ url: ws, retryAttempts: 0, ...options });
    try {
      await body(client);
    } finally {
      await client.dispose();
    }
  };

  // Every result of one operation, once the server completes it.
  const all = (client, payload) =>
    new Promise((resolve, reject) => {
      const seen = [];
      client.subscribe(payload, { next: (result) => seen.push(result), error: reject, complete: () => resolve(seen) });
    });

  s.check("query, mutation and variables", () =>
    using({}, async (client) => {
      assert.deepEqual(await all(client, { query: 'query { hello(name: "ws") }' }), [{ data: { hello: "hello, ws" } }]);
      const added = await all(client, {
        query: ADD_POST,
        variables: { input: { title: "Zeta", clientMutationId: "w1" } },
      });
      assert.deepEqual(added, [{ data: { addPost: { clientMutationId: "w1", post: { title: "Zeta" } } } }]);
    }),
  );

  s.check("connection_init payload", () =>
    using({ connectionParams: { token: "socket" } }, async (client) => {
      assert.deepEqual(await all(client, { query: "{ viewer }" }), [{ data: { viewer: "socket" } }]);
    }),
  );

  s.check("request error", () =>
    using({}, async (client) => {
      await assert.rejects(all(client, { query: "{ helo }" }), (errors) => errors[0].message === UNKNOWN_FIELD);
      // The socket stays open after an `error` message.
      assert.equal((await all(client, { query: "{ hello }" }))[0].data.hello, "hello, world");
    }),
  );

  s.check("field error beside data", () =>
    using({}, async (client) => {
      const [result] = await all(client, { query: "{ maybeFail hello }" });
      assert.deepEqual(result.data, { maybeFail: null, hello: "hello, world" });
      assert.deepEqual(result.errors[0].path, ["maybeFail"]);
    }),
  );

  s.check("subscription", () =>
    using({}, async (client) => {
      const seen = await all(client, { query: "subscription { countdown(from: 2) }" });
      assert.deepEqual(seen.map((r) => r.data.countdown), [2, 1, 0]);
    }),
  );

  s.check("@defer payloads", () =>
    using({}, async (client) => {
      const seen = await all(client, { query: "{ hello ... @defer { slow } }" });
      assert.equal(seen.length, 2);
      assert.deepEqual(seen[0].data, { hello: "hello, world" });
      assert.equal(seen[0].hasNext, true);
      assert.deepEqual(seen[1].incremental[0].data, { slow: "slow done" });
      assert.equal(seen[1].hasNext, false);
    }),
  );

  s.check("cancel one of several operations", () =>
    using({}, async (client) => {
      const events = [];
      const listen = (topic) =>
        client.subscribe(
          { query: POST_ADDED, variables: { topic } },
          { next: (r) => events.push([topic, r.data.postAdded.title]), error: () => {}, complete: () => {} },
        );
      const stopKept = listen("ws-kept");
      const stopLeft = listen("ws-left");
      await listening(http, "ws-kept", 1);
      await listening(http, "ws-left", 1);
      stopLeft();
      await listening(http, "ws-left", 0);
      await all(client, { query: ADD_POST, variables: { input: { title: "Eta", topic: "ws-kept" } } });
      await listening(http, "ws-kept", 1);
      assert.deepEqual(events, [["ws-kept", "Eta"]]);
      stopKept();
      await listening(http, "ws-kept", 0);
    }),
  );

  s.check("ping and pong", () => {
    let pong;
    const answered = new Promise((resolve) => (pong = resolve));
    return using({ keepAlive: 50, lazy: false, on: { pong: (received) => received && pong() } }, async () => {
      await answered;
    });
  });

  return s;
}
