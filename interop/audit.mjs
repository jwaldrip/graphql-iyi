// graphql-http's server audit. It runs twice: as it comes, and with a preflight header on its
// GETs, without which the CSRF guard refuses them before any GraphQL rule is reached.
import { serverAudits } from "graphql-http";
import { version } from "./lib.mjs";

// Audits that ask for another status than GraphQL over HTTP, September 2026, section 5.4 gives.
// Each is expected to fail: the run fails if one passes, or if any other MUST or SHOULD fails.
const differs = {
  "572B": "asks 200 for an unparsable document with application/json; 5.4 says 400",
  FDE2: "asks 200 with application/json; its document does not parse, which 5.4 says is 400",
  "7B9B": "asks 200 for uncoercible variables with application/json; 5.4 says 422",
  "86EE": "asks 400 for uncoercible variables; 5.4 says 422",
};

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
    let failed = false;
    for (const one of serverAudits({ url: http, fetchFn })) {
      const result = await one.fn();
      const level = result.name.split(" ")[0];
      const why = differs[result.id];
      counts[level][1] += 1;
      if (result.status === "ok") {
        counts[level][0] += 1;
        if (why) {
          failed = true;
          notes.push(`unexpected pass ${result.id} ${result.name}: it was listed as: ${why}`);
        }
      } else if (why) {
        notes.push(`differs ${result.id} ${result.name}: ${why}`);
      } else {
        notes.push(`${result.status} ${result.id} ${result.name}: ${result.reason}`);
        if (level !== "MAY") failed = true;
      }
    }
    const summary = Object.entries(counts)
      .map(([level, [ok, all]]) => `${level} ${ok}/${all}`)
      .join(", ");
    console.log(`${failed ? "FAIL" : "PASS"} graphql-http ${version("graphql-http")} server audit, ${how}: ${summary}`);
    for (const note of notes) console.log(`  ${note}`);
    if (failed) passed = false;
  }
  return passed;
}
