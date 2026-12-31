// The network code docs/relay-and-apollo.md tells users to write, loaded from the page itself,
// so what is tested is what is documented. Node strips the types.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const page = readFileSync(new URL("../docs/relay-and-apollo.md", import.meta.url), "utf8");

export async function documented(heading) {
  const section = page.split(`\n## ${heading}\n`)[1];
  const block = section?.match(/\n```ts\n([\s\S]*?)\n```\n/);
  if (!block) throw new Error(`docs/relay-and-apollo.md has no TypeScript block under "${heading}"`);
  // relay-runtime is CommonJS, whose names Node cannot import one by one. A bundler can.
  const code = block[1].replace(
    /^import \{([^}]*)\} from "relay-runtime";$/m,
    'import relayRuntime from "relay-runtime";\nconst {$1} = relayRuntime;',
  );
  const directory = new URL("./__generated__/", import.meta.url);
  mkdirSync(directory, { recursive: true });
  const file = new URL(`${heading.toLowerCase().replaceAll(" ", "-")}.ts`, directory);
  writeFileSync(file, code);
  return import(file);
}

// The documented code asks for "/graphql", as a page served beside the server would. Runs
// *body* with `fetch` resolving such a path against *url*.
export async function beside(url, body) {
  const real = globalThis.fetch;
  globalThis.fetch = (input, init) => real(typeof input === "string" ? new URL(input, url) : input, init);
  try {
    return await body();
  } finally {
    globalThis.fetch = real;
  }
}
