import assert from "node:assert/strict";
import { createClient } from "graphql-ws";
import relayRuntime from "relay-runtime";
import { beside, documented } from "../documented.mjs";
import { TITLES, listening, suite, version } from "../lib.mjs";

const {
  ConnectionHandler,
  Environment,
  Network,
  Observable,
  RecordSource,
  Store,
  commitMutation,
  createOperationDescriptor,
  fetchQuery,
  getRequest,
  getSelector,
  requestSubscription,
} = relayRuntime;

// What relay-compiler wrote from relay/operations.js.
const artifact = async (name) => (await import(`../relay/__generated__/${name}.graphql.js`)).default;

export default async function relay({ http, ws }) {
  const s = suite(`relay-runtime ${version("relay-runtime")} (relay-compiler ${version("relay-compiler")})`);
  const Hello = await artifact("operationsHelloQuery");
  const Node = await artifact("operationsNodeQuery");
  const Feed = await artifact("operationsFeedQuery");
  const Partial = await artifact("operationsPartialQuery");
  const Fail = await artifact("operationsFailQuery");
  const Defer = await artifact("operationsDeferQuery");
  const Slow = await artifact("operationsSlowFragment");
  const Stream = await artifact("operationsStreamQuery");
  const Summary = await artifact("operationsSummaryFragment");
  const AddPost = await artifact("operationsAddPostMutation");
  const Upload = await artifact("operationsUploadMutation");
  const Countdown = await artifact("operationsCountdownSubscription");
  const PostAdded = await artifact("operationsPostAddedSubscription");

  // The environment of docs/relay-and-apollo.md: its fetch function asks for deferSpec=20220824.
  const page = await documented("Relay");
  const environment = page.environment;
  const get = (query, variables = {}) => beside(http, () => fetchQuery(environment, query, variables).toPromise());

  // Executes a query and reads the store after every response the network function hands over.
  const executed = (query, read) =>
    beside(http, () => {
      const operation = createOperationDescriptor(getRequest(query), {});
      environment.retain(operation);
      const seen = [];
      return new Promise((resolve, reject) => {
        environment.execute({ operation }).subscribe({
          next: () => seen.push(read(environment.lookup(operation.fragment).data)),
          error: reject,
          complete: () => resolve(seen),
        });
      });
    });

  s.check("query with variables", async () => {
    const data = await get(Hello, { name: "relay" });
    assert.equal(data.hello, "hello, relay");
    assert.equal(data.viewer, null);
  });

  s.check("connection pages and node(id:)", async () => {
    const first = await get(Feed, { count: 2 });
    assert.equal(first.posts.pageInfo.hasNextPage, true);
    const second = await get(Feed, { count: 2, cursor: first.posts.pageInfo.endCursor });
    // Relay merged the two pages into one connection, which both reading and the store show.
    assert.equal(second.posts.edges.length, 4);
    let titles;
    let id;
    environment.commitUpdate((store) => {
      const edges = ConnectionHandler.getConnection(store.getRoot(), "operations_posts").getLinkedRecords("edges");
      titles = edges.map((edge) => edge.getLinkedRecord("node").getValue("title"));
      id = edges[0].getLinkedRecord("node").getDataID();
    });
    assert.deepEqual(titles, TITLES.slice(0, 4));
    assert.equal((await get(Node, { id })).node.title, "Alpha");
  });

  s.check("field error beside data", async () => {
    const data = await get(Partial);
    assert.equal(data.maybeFail, null);
    assert.equal(data.hello, "hello, world");
  });

  s.check("field error that leaves no data", async () => {
    await assert.rejects(get(Fail), /That field failed\./);
  });

  s.check("mutation", async () => {
    const response = await beside(http, () =>
      new Promise((resolve, reject) => {
        commitMutation(environment, {
          mutation: AddPost,
          variables: { input: { title: "Zeta", clientMutationId: "r1" } },
          onCompleted: resolve,
          onError: reject,
        });
      }),
    );
    assert.equal(response.addPost.clientMutationId, "r1");
    assert.equal(response.addPost.post.title, "Zeta");
  });

  s.check("@defer", async () => {
    const seen = await executed(Defer, (data) => {
      const slow = environment.lookup(getSelector(Slow, data));
      return { hello: data.hello, slow: slow.data?.slow, missing: slow.isMissingData };
    });
    assert.deepEqual(seen[0], { hello: "hello, world", slow: undefined, missing: true });
    assert.deepEqual(seen.at(-1), { hello: "hello, world", slow: "slow done", missing: false });
  });

  s.check("@stream with @defer inside", async () => {
    const seen = await executed(Stream, (data) =>
      data.recent.map((post) => ({
        title: post.title,
        summary: environment.lookup(getSelector(Summary, post)).data?.summary,
      })),
    );
    assert.ok(seen.length > 1, "the list arrived in one piece");
    assert.equal(seen[0].length, 1);
    assert.deepEqual(seen.at(-1), TITLES.map((title) => ({ title, summary: `About ${title}` })));
  });

  // Subscriptions, as Relay's documentation wires them to graphql-ws.
  s.check("subscriptions over graphql-ws", async () => {
    const socket = createClient({ url: ws, retryAttempts: 0 });
    const subscribed = new Environment({
      network: Network.create(
        () => {
          throw new Error("this environment only subscribes");
        },
        (request, variables) =>
          Observable.create((sink) =>
            socket.subscribe({ operationName: request.name, query: request.text, variables }, sink),
          ),
      ),
      store: new Store(new RecordSource()),
    });
    try {
      const counted = [];
      await new Promise((resolve, reject) => {
        requestSubscription(subscribed, {
          subscription: Countdown,
          variables: {},
          onNext: (data) => counted.push(data.countdown),
          onError: reject,
          onCompleted: resolve,
        });
      });
      assert.deepEqual(counted, [2, 1, 0]);

      let subscription;
      const event = new Promise((resolve, reject) => {
        subscription = requestSubscription(subscribed, {
          subscription: PostAdded,
          variables: { topic: "relay" },
          onNext: resolve,
          onError: reject,
        });
      });
      await listening(http, "relay", 1);
      await beside(http, () =>
        new Promise((resolve, reject) => {
          commitMutation(environment, {
            mutation: AddPost,
            variables: { input: { title: "Zeta", topic: "relay" } },
            onCompleted: resolve,
            onError: reject,
          });
        }),
      );
      assert.equal((await event).postAdded.title, "Zeta");
      subscription.dispose();
      await listening(http, "relay", 0);
    } finally {
      await socket.dispose();
    }
  });

  // Relay hands `uploadables` to the network function, which builds the multipart request.
  s.check("file upload", async () => {
    const send = async (request, variables, cacheConfig, uploadables) => {
      const form = new FormData();
      form.append("operations", JSON.stringify({ query: request.text, operationName: request.name, variables }));
      const paths = Object.keys(uploadables);
      form.append("map", JSON.stringify(Object.fromEntries(paths.map((path, i) => [i, [path]]))));
      paths.forEach((path, i) => form.append(String(i), uploadables[path]));
      const headers = { "GraphQL-Require-Preflight": "1" };
      return (await fetch(http, { method: "POST", headers, body: form })).json();
    };
    const uploading = new Environment({ network: Network.create(send), store: new Store(new RecordSource()) });
    const text = "relay\r\n---\r\nupload\r\n";
    const response = await new Promise((resolve, reject) => {
      commitMutation(uploading, {
        mutation: Upload,
        variables: { file: null },
        uploadables: { "variables.file": new File([text], "relay.txt", { type: "text/plain" }) },
        onCompleted: resolve,
        onError: reject,
      });
    });
    assert.deepEqual(response.upload, {
      filename: "relay.txt",
      contentType: "text/plain",
      size: text.length,
      text,
    });
  });

  return s;
}
