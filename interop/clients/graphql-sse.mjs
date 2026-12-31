import assert from "node:assert/strict";
import { createClient } from "graphql-sse";
import { UNKNOWN_FIELD, listening, suite, version } from "../lib.mjs";

const ADD_POST = "mutation($input: AddPostInput!) { addPost(input: $input) { clientMutationId post { title } } }";
const POST_ADDED = "subscription($topic: String!) { postAdded(topic: $topic) { title } }";

export default function graphqlSse({ http, sse }) {
  const s = suite(`graphql-sse ${version("graphql-sse")}`);

  // Every result of one operation, once the server completes it.
  const all = (client, payload) =>
    new Promise((resolve, reject) => {
      const seen = [];
      client.subscribe(payload, { next: (result) => seen.push(result), error: reject, complete: () => resolve(seen) });
    });

  for (const singleConnection of [false, true]) {
    const mode = singleConnection ? "single connection" : "distinct connections";
    const check = (name, body) =>
      s.check(`${mode}: ${name}`, async () => {
        const client = createClient({
          url: sse,
          singleConnection,
          retryAttempts: 0,
          headers: { Authorization: "events" },
        });
        try {
          await body(client);
        } finally {
          client.dispose();
        }
      });

    check("query, mutation and headers", async (client) => {
      assert.deepEqual(await all(client, { query: "{ hello viewer }" }), [
        { data: { hello: "hello, world", viewer: "events" } },
      ]);
      const added = await all(client, {
        query: ADD_POST,
        variables: { input: { title: "Zeta", clientMutationId: "e1" } },
      });
      assert.deepEqual(added, [{ data: { addPost: { clientMutationId: "e1", post: { title: "Zeta" } } } }]);
    });

    check("request and field errors", async (client) => {
      if (singleConnection) {
        // PROTOCOL.md streams only results and leaves request problems to GraphQL over HTTP, so
        // the POST is refused, as graphql-sse's own server does.
        await assert.rejects(all(client, { query: "{ helo }" }), async (error) => {
          assert.equal(error.response.status, 422);
          assert.equal((await error.response.json()).errors[0].message, UNKNOWN_FIELD);
          return true;
        });
      } else {
        const [refused] = await all(client, { query: "{ helo }" });
        assert.equal(refused.errors[0].message, UNKNOWN_FIELD);
      }
      const [partial] = await all(client, { query: "{ maybeFail hello }" });
      assert.deepEqual(partial.data, { maybeFail: null, hello: "hello, world" });
      assert.deepEqual(partial.errors[0].path, ["maybeFail"]);
    });

    check("subscription", async (client) => {
      const seen = await all(client, { query: "subscription { countdown(from: 2) }" });
      assert.deepEqual(seen.map((r) => r.data.countdown), [2, 1, 0]);
    });

    check("@defer payloads", async (client) => {
      const seen = await all(client, { query: "{ hello ... @defer { slow } }" });
      assert.equal(seen.length, 2);
      assert.deepEqual(seen[0].data, { hello: "hello, world" });
      assert.deepEqual(seen[1].incremental[0].data, { slow: "slow done" });
      assert.equal(seen[1].hasNext, false);
    });

    check("event from a mutation, then cancel", async (client) => {
      const topic = singleConnection ? "sse-single" : "sse-distinct";
      let stop;
      const event = new Promise((resolve, reject) => {
        stop = client.subscribe(
          { query: POST_ADDED, variables: { topic } },
          { next: resolve, error: reject, complete: () => {} },
        );
      });
      await listening(http, topic, 1);
      await all(client, { query: ADD_POST, variables: { input: { title: "Theta", topic } } });
      assert.equal((await event).data.postAdded.title, "Theta");
      stop();
      await listening(http, topic, 0);
    });
  }

  return s;
}
