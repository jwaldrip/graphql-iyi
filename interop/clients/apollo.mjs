import assert from "node:assert/strict";
import { ApolloClient, HttpLink, InMemoryCache, gql, CombinedGraphQLErrors, ServerError } from "@apollo/client";
import { Defer20220824Handler, GraphQL17Alpha9Handler } from "@apollo/client/incremental";
import { BatchHttpLink } from "@apollo/client/link/batch-http";
import { PersistedQueryLink } from "@apollo/client/link/persisted-queries";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import UploadHttpLink from "apollo-upload-client/UploadHttpLink.mjs";
import { createClient } from "graphql-ws";
import { beside, documented } from "../documented.mjs";
import { TITLES, UNKNOWN_FIELD, listening, recording, sha256, suite, version } from "../lib.mjs";

const PREFLIGHT = { "Apollo-Require-Preflight": "1" };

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

const DEFER = gql`
  query Deferred {
    hello
    ... @defer {
      slow
    }
  }
`;

const STREAM = gql`
  query Streamed {
    recent @stream(initialCount: 1) {
      title
      ... @defer {
        summary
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

const summaries = TITLES.map((title) => ({ __typename: "Post", title, summary: `About ${title}` }));

export default function apollo({ http, ws }) {
  const s = suite(`apollo-client ${version("@apollo/client")} (apollo-upload-client ${version("apollo-upload-client")})`);
  const make = (link, incrementalHandler) =>
    new ApolloClient({ link, cache: new InMemoryCache(), ...(incrementalHandler && { incrementalHandler }) });
  const plain = (options = {}) => make(new HttpLink({ uri: http, ...options }));

  // Every result a watched query shows, from its first data to the complete one.
  const watched = (client, query) =>
    new Promise((resolve, reject) => {
      const seen = [];
      const subscription = client.watchQuery({ query }).subscribe({
        next: (result) => {
          if (result.error) return reject(result.error);
          if (result.dataState === "empty") return;
          seen.push(structuredClone(result.data));
          if (result.dataState === "complete" && !result.loading) {
            setTimeout(() => subscription.unsubscribe());
            resolve(seen);
          }
        },
        error: reject,
      });
    });

  const incremental = async (client) => {
    const deferred = await watched(client, DEFER);
    assert.deepEqual(deferred[0], { hello: "hello, world" });
    assert.deepEqual(deferred.at(-1), { hello: "hello, world", slow: "slow done" });
    const streamed = await watched(client, STREAM);
    assert.ok(streamed.length > 1, "the list arrived in one piece");
    assert.ok(streamed[0].recent.length < TITLES.length || !streamed[0].recent[0].summary);
    assert.deepEqual(streamed.at(-1), { recent: summaries });
  };

  const finished = (client, query) =>
    new Promise((resolve, reject) => {
      const values = [];
      client.subscribe({ query }).subscribe({
        next: ({ data, error }) => (error ? reject(error) : values.push(data.countdown)),
        error: reject,
        complete: () => resolve(values),
      });
    });

  // A subscription gets the post a mutation adds, and leaving it frees the server's source.
  const published = async (client, topic) => {
    let subscription;
    const event = new Promise((resolve, reject) => {
      subscription = client.subscribe({ query: POST_ADDED, variables: { topic } }).subscribe({
        next: ({ data, error }) => (error ? reject(error) : resolve(data)),
        error: reject,
      });
    });
    await listening(http, topic, 1);
    await client.mutate({ mutation: ADD_POST, variables: { input: { title: "Zeta", topic } } });
    assert.equal((await event).postAdded.title, "Zeta");
    subscription.unsubscribe();
    await listening(http, topic, 0);
  };

  s.check("query with variables and headers", async () => {
    const client = plain({ headers: { Authorization: "apollo" } });
    const { data } = await client.query({
      query: gql`
        query Hello($name: String!) {
          hello(name: $name)
          viewer
        }
      `,
      variables: { name: "apollo" },
    });
    assert.deepEqual(data, { hello: "hello, apollo", viewer: "apollo" });
  });

  s.check("mutation", async () => {
    const { data } = await plain().mutate({
      mutation: ADD_POST,
      variables: { input: { title: "Zeta", clientMutationId: "a1" } },
    });
    assert.equal(data.addPost.clientMutationId, "a1");
    assert.equal(data.addPost.post.title, "Zeta");
    assert.ok(data.addPost.post.id);
  });

  s.check("connection pages", async () => {
    const client = plain();
    const query = gql`
      query Page($after: String) {
        posts(first: 2, after: $after) {
          edges {
            node {
              id
              title
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;
    const first = await client.query({ query });
    const second = await client.query({ query, variables: { after: first.data.posts.pageInfo.endCursor } });
    const titles = [...first.data.posts.edges, ...second.data.posts.edges].map((edge) => edge.node.title);
    assert.deepEqual(titles, TITLES.slice(0, 4));
    assert.equal(second.data.posts.pageInfo.hasNextPage, true);
  });

  s.check("request error", async () => {
    await assert.rejects(
      plain().query({ query: gql`{ helo }` }),
      (error) => CombinedGraphQLErrors.is(error) && error.errors[0].message === UNKNOWN_FIELD,
    );
  });

  s.check("field error beside data", async () => {
    const { data, error } = await plain().query({ query: gql`{ maybeFail hello }`, errorPolicy: "all" });
    assert.deepEqual(data, { maybeFail: null, hello: "hello, world" });
    assert.ok(CombinedGraphQLErrors.is(error));
    assert.deepEqual(error.errors[0].path, ["maybeFail"]);
    assert.equal(error.errors[0].extensions.code, "BROKEN");
  });

  s.check("@defer and @stream, incrementalSpec=v0.2", () =>
    incremental(make(new HttpLink({ uri: http }), new GraphQL17Alpha9Handler())),
  );

  s.check("@defer and @stream, deferSpec=20220824", () =>
    incremental(make(new HttpLink({ uri: http }), new Defer20220824Handler())),
  );

  s.check("the client docs/relay-and-apollo.md shows", () =>
    beside(http, async () => {
      const { client } = await documented("Apollo Client");
      await incremental(client);
    }),
  );

  s.check("multipart subscription", async () => {
    const client = plain();
    assert.deepEqual(await finished(client, COUNTDOWN), [2, 1, 0]);
    await published(client, "apollo-http");
  });

  s.check("graphql-ws subscription", async () => {
    const socket = createClient({ url: ws, retryAttempts: 0 });
    try {
      const client = make(new GraphQLWsLink(socket));
      assert.deepEqual(await finished(client, COUNTDOWN), [2, 1, 0]);
      await published(client, "apollo-ws");
    } finally {
      await socket.dispose();
    }
  });

  s.check("automatic persisted queries", async () => {
    for (const useGETForHashedQueries of [false, true]) {
      const wire = recording();
      const link = new PersistedQueryLink({ sha256, useGETForHashedQueries }).concat(
        new HttpLink({ uri: http, fetch: wire.fetch, headers: PREFLIGHT }),
      );
      const name = useGETForHashedQueries ? "apolloGet" : "apolloPost";
      const query = gql`query Persisted${useGETForHashedQueries ? "Get" : "Post"} { hello(name: "${name}") }`;
      assert.equal((await make(link).query({ query })).data.hello, `hello, ${name}`);
      assert.equal(wire.sent.length, 2, "a miss, then the text with its hash");
      assert.equal((await make(link).query({ query })).data.hello, `hello, ${name}`);
      assert.equal(wire.sent.length, 3);
      const last = wire.sent[2];
      assert.equal(last.method, useGETForHashedQueries ? "GET" : "POST");
      if (useGETForHashedQueries) assert.equal(last.url.searchParams.get("query"), null);
      else assert.equal(last.body.query, undefined);
    }
  });

  s.check("file uploads", async () => {
    const client = make(new UploadHttpLink({ uri: http, headers: PREFLIGHT }));
    const text = "apollo\r\n---\r\nupload\r\n";
    const file = (name) => new File([text], name, { type: "text/plain" });
    const one = await client.mutate({
      mutation: gql`
        mutation Upload($file: Upload!) {
          upload(file: $file) {
            filename
            contentType
            size
            text
          }
        }
      `,
      variables: { file: file("one.txt") },
    });
    assert.deepEqual(one.data.upload, {
      __typename: "UploadedFile",
      filename: "one.txt",
      contentType: "text/plain",
      size: text.length,
      text,
    });
    const many = await client.mutate({
      mutation: gql`
        mutation UploadMany($files: [Upload!]!) {
          uploadMany(files: $files) {
            filename
            text
          }
        }
      `,
      variables: { files: [file("two.txt"), file("three.txt")] },
    });
    assert.deepEqual(many.data.uploadMany.map((f) => [f.filename, f.text]), [["two.txt", text], ["three.txt", text]]);
  });

  s.check("an upload without a preflight header is refused", async () => {
    const client = make(new UploadHttpLink({ uri: http }));
    await assert.rejects(
      client.mutate({
        mutation: gql`
          mutation Forged($file: Upload!) {
            upload(file: $file) {
              size
            }
          }
        `,
        variables: { file: new File(["x"], "x.txt") },
      }),
      (error) => ServerError.is(error) || CombinedGraphQLErrors.is(error),
    );
  });

  s.check("batched operations", async () => {
    const wire = recording();
    const client = make(new BatchHttpLink({ uri: http, fetch: wire.fetch, batchInterval: 20 }));
    const [a, b] = await Promise.all([
      client.query({ query: gql`query BatchA { a: hello(name: "a") }` }),
      client.query({ query: gql`query BatchB { b: hello(name: "b") }` }),
    ]);
    assert.equal(a.data.a, "hello, a");
    assert.equal(b.data.b, "hello, b");
    assert.equal(wire.sent.length, 1);
    assert.equal(wire.sent[0].body.length, 2);
  });

  return s;
}
