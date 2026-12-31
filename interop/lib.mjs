// What every client's suite shares: a list of named checks, a runner that gives each one a
// time limit, and a few helpers that look at the server from outside the client under test.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const CHECK_TIMEOUT_MS = 15000;

export const version = (name) =>
  JSON.parse(readFileSync(new URL(`./node_modules/${name}/package.json`, import.meta.url))).version;

export function suite(title) {
  const checks = [];
  return { title, checks, check: (name, run) => checks.push({ name, run }) };
}

export async function run({ title, checks }) {
  const failed = [];
  for (const { name, run: body } of checks) {
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no result within ${CHECK_TIMEOUT_MS} ms`)), CHECK_TIMEOUT_MS);
    });
    const real = globalThis.fetch;
    globalThis.fetch = async (...args) => {
      const res = await real(...args);
      if (res.status === 294) console.log(`saw 294 in ${title} :: ${name}`);
      return res;
    };
    try {
      await Promise.race([body(), limit]);
      globalThis.fetch = real;
    } catch (error) {
      failed.push({ name, error });
    } finally {
      clearTimeout(timer);
    }
  }
  const passed = checks.length - failed.length;
  console.log(`${failed.length ? "FAIL" : "PASS"} ${title}: ${passed}/${checks.length} checks (${checks.map((c) => c.name).join(", ")})`);
  for (const { name, error } of failed) {
    console.log(`  ${name}:`);
    console.log(String(error?.stack ?? error).replace(/^/gm, "    "));
    if (error?.cause) console.log(`    cause: ${error.cause.stack ?? error.cause}`);
  }
  return failed.length === 0;
}

export const sha256 = (text) => createHash("sha256").update(text).digest("hex");

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function until(what, condition, ms = 5000) {
  const deadline = Date.now() + ms;
  for (;;) {
    if (await condition()) return;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

// How many subscriptions the server holds on *topic*, asked with plain fetch so the answer does
// not depend on the client being tested.
export async function listeners(url, topic) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "query($topic: String!) { listeners(topic: $topic) }", variables: { topic } }),
  });
  return (await response.json()).data.listeners;
}

export const listening = (url, topic, count) =>
  until(`${count} listeners on ${topic}`, async () => (await listeners(url, topic)) === count);

// A fetch that records each request it sends.
export function recording() {
  const sent = [];
  const send = (input, init = {}) => {
    const url = new URL(input);
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    sent.push({ method: init.method ?? "GET", url, body, headers: new Headers(init.headers) });
    return fetch(input, init);
  };
  return { sent, fetch: send };
}

// The server's own error for a field it does not have.
export const UNKNOWN_FIELD = 'Cannot query field "helo" on type "Query". Did you mean "hello"?';

// Apollo Client and urql add `__typename` to selections of their own accord.
export const bare = (value) =>
  JSON.parse(JSON.stringify(value, (key, held) => (key === "__typename" ? undefined : held)));

export const TITLES = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon"];
