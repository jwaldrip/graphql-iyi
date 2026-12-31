// Starts the server, runs every client's suite and the audit against it, and exits 1 if any
// check, or any MUST or SHOULD audit, failed.
//
//   node run.mjs ./server
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import audit from "./audit.mjs";
import apollo from "./clients/apollo.mjs";
import graphqlSse from "./clients/graphql-sse.mjs";
import graphqlWs from "./clients/graphql-ws.mjs";
import relay from "./clients/relay.mjs";
import urql from "./clients/urql.mjs";
import { run, until } from "./lib.mjs";

const binary = process.argv[2];
if (!binary) throw new Error("usage: node run.mjs <server binary>");

const port = await new Promise((resolve) => {
  const probe = createServer();
  probe.listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

let finished = false;
const server = spawn(binary, ["serve", String(port)], { stdio: "inherit" });
server.on("exit", (code, signal) => {
  if (finished) return;
  console.log(`FAIL the server exited during the run: ${signal ?? code}`);
  process.exit(1);
});
process.on("exit", () => server.kill());

const context = {
  http: `http://127.0.0.1:${port}/graphql`,
  ws: `ws://127.0.0.1:${port}/ws`,
  sse: `http://127.0.0.1:${port}/sse`,
};

// A rejection nobody awaited is a client or a server doing something no check looked for.
let stray = 0;
process.on("unhandledRejection", (error) => {
  stray += 1;
  console.log(`unhandled rejection: ${error?.stack ?? error}`);
});

await until("the server", async () => {
  try {
    const headers = { "content-type": "application/json" };
    return (await fetch(context.http, { method: "POST", headers, body: '{"query":"{ __typename }"}' })).ok;
  } catch {
    return false;
  }
});

let passed = true;
for (const client of [apollo, urql, relay, graphqlWs, graphqlSse]) {
  passed = (await run(await client(context))) && passed;
}
passed = (await audit(context)) && passed;

finished = true;
if (stray > 0) console.log(`FAIL ${stray} unhandled rejections`);
process.exit(passed && stray === 0 ? 0 : 1);
