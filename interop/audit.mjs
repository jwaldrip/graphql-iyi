// graphql-http's server audit. It runs twice: as it comes, and with a preflight header on its
// GETs, without which the CSRF guard refuses them before any GraphQL rule is reached.
import { serverAudits } from "graphql-http";
import { version } from "./lib.mjs";

const preflighted = (input, init = {}) => {
  const headers = new Headers(init.headers);
  if ((init.method ?? "GET") === "GET") headers.set("GraphQL-Require-Preflight", "1");
  return fetch(input, { ...init, headers });
};

export default async function audit({ http }) {
  let passed = true;
  for (const [how, fetchFn] of [["as shipped", fetch], ["GETs preflighted", preflighted]]) {
    const counts = { MUST: [0, 0], SHOULD: [0, 0], MAY: [0, 0] };
    const notes = [];
    for (const one of serverAudits({ url: http, fetchFn })) {
      const result = await one.fn();
      const level = result.name.split(" ")[0];
      counts[level][1] += 1;
      if (result.status === "ok") {
        counts[level][0] += 1;
      } else {
        notes.push(`${result.status} ${result.id} ${result.name}: ${result.reason}`);
        if (level !== "MAY") passed = false;
      }
    }
    const summary = Object.entries(counts)
      .map(([level, [ok, all]]) => `${level} ${ok}/${all}`)
      .join(", ");
    const failed = ["MUST", "SHOULD"].some((level) => counts[level][0] !== counts[level][1]);
    console.log(`${failed ? "FAIL" : "PASS"} graphql-http ${version("graphql-http")} server audit, ${how}: ${summary}`);
    for (const note of notes) console.log(`  ${note}`);
  }
  return passed;
}
