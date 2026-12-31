// Builds the website into site/_site with nothing but Node.
//
//   node site/build.mjs
//
// It fails when a code sample, here or in README.md, is not word for word in the
// file it names, when a local link or anchor goes nowhere, or when prose holds a
// dash or an emoji the house style does not use.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const site = dirname(fileURLToPath(import.meta.url));
const repo = resolve(site, "..");
const out = join(site, "_site");
const GITHUB = "https://github.com/jwaldrip/graphql-iyi";
const BASE = "https://jwaldrip.github.io/graphql-iyi/";

const problems = [];
const read = (path) => readFileSync(join(repo, path), "utf8");
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (text) => text.toLowerCase().replace(/`/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---- samples ---------------------------------------------------------------

// Where *lines* begin in *file* from *start* on, whatever their common indent; -1 when nowhere.
function find(file, lines, start) {
  for (let at = start; at + lines.length <= file.length; at++) {
    const first = lines.findIndex((line) => line.trim() !== "");
    const indent = file[at + first].slice(0, file[at + first].length - lines[first].length);
    if (indent.trim() !== "") continue;
    if (lines.every((line, i) => (line.trim() === "" ? file[at + i].trim() === "" : file[at + i] === indent + line))) return at;
  }
  return -1;
}

// Checks *code* against *source*. A line that is only `# ...` stands for lines left out.
function check(code, source, where) {
  if (!existsSync(join(repo, source))) return problems.push(`${where}: no file ${source}`);
  const file = read(source).split("\n");
  let from = 0;
  for (const part of code.split(/^\s*(?:# )?\.\.\.$/m)) {
    const lines = part.replace(/^\n+|\s+$/g, "").split("\n");
    if (lines.join("").trim() === "") continue;
    const at = find(file, lines, from);
    if (at < 0) return problems.push(`${where}: not in ${source}:\n    ${lines.slice(0, 4).join("\n    ")}`);
    from = at + lines.length;
  }
}

const WORDS = {
  iyi: /^(module|import|pub|class|struct|trait|impl|for|enum|def|abstract|private|end|do|if|unless|else|elsif|case|when|then|while|return|nil|true|false|self|getter|property|on|as|forall|graphql_\w+|field|authorize|node_field|expose|client_mutation_id|test|puts)$/,
  graphql: /^(query|mutation|subscription|fragment|on|type|interface|union|enum|input|scalar|implements|directive|extend|schema|true|false|null)$/,
  ts: /^(import|export|from|const|let|new|return|async|await|function|for|of|if|else|continue|yield|type|throw|true|false|null|undefined)$/,
};
const TOKENS = {
  iyi: /(?<note>#(?!\{).*)|(?<text>%?"(?:\\.|[^"\\])*")|(?<mark>@\[)|(?<name>[A-Za-z_]\w*[?!]?)|(?<rest>[^A-Za-z_"#@%]+|.)/g,
  graphql: /(?<note>#.*)|(?<text>"""[^]*?"""|"(?:\\.|[^"\\])*")|(?<mark>@\w+)|(?<name>[$]?[A-Za-z_]\w*)|(?<rest>[^A-Za-z_"#@$]+|.)/g,
  ts: /(?<note>\/\/.*)|(?<text>"(?:\\.|[^"\\])*"|`[^`]*`)|(?<name>[A-Za-z_$][\w$]*)|(?<rest>[^A-Za-z_$"`/]+|.)/g,
  json: /(?<key>"(?:\\.|[^"\\])*"(?=:))|(?<text>"(?:\\.|[^"\\])*")|(?<rest>[^"]+)/g,
};

function paint(code, lang) {
  const tokens = TOKENS[lang];
  if (!tokens) return escape(code);
  let html = "";
  for (const { groups } of code.matchAll(tokens)) {
    const [kind, text] = Object.entries(groups).find(([, value]) => value !== undefined);
    let style = kind;
    if (kind === "name") style = WORDS[lang]?.test(text) ? "word" : /^[A-Z]/.test(text) ? "type" : "rest";
    html += style === "rest" ? escape(text) : `<i class="${style}">${escape(text)}</i>`;
  }
  return html;
}

const isLang = (word) => ({ crystal: "iyi" })[word] ?? word;

function dedent(code) {
  const lines = code.replace(/\n$/, "").split("\n");
  const indent = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.search(/\S/)));
  return lines.map((line) => line.slice(indent)).join("\n");
}

function sample(code, info, where) {
  const [word, source] = info.trim().split(/\s+/);
  const lang = isLang(word ?? "");
  if (source) check(code, source, where);
  else if (lang !== "sh") problems.push(`${where}: a \`${word}\` sample names no source file`);
  const from = source ? `<figcaption><a href="${GITHUB}/blob/main/${source}">${source}</a></figcaption>` : "";
  return `<figure class="code ${lang}"><pre tabindex="0"><code>${paint(dedent(code), lang)}</code></pre>${from}</figure>`;
}

// ---- Markdown, the part of it these pages use --------------------------------

function inline(text) {
  const held = [];
  const hold = (html) => `\u0001${held.push(html) - 1}\u0001`;
  return escape(text.replace(/`([^`]+)`/g, (_, code) => hold(`<code${code.length < 24 ? ' class="short"' : ""}>${escape(code.replace(/\\\|/g, "|"))}</code>`)))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => `<a href="${href.replace(/^(?!https?:|#)([^#]+)\.md/, "$1.html")}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\u0001(\d+)\u0001/g, (_, i) => held[i]);
}

function markdown(text, where) {
  const lines = text.split("\n");
  const headings = [];
  let html = "";
  let title = "";
  let i = 0;
  const cells = (line) => line.replace(/^\||\|\s*$/g, "").split(/(?<!\\)\|/).map((cell) => inline(cell.trim()));
  while (i < lines.length) {
    const line = lines[i];
    let match;
    if (line.trim() === "") i++;
    else if ((match = line.match(/^```(.*)$/))) {
      const end = lines.indexOf("```", i + 1);
      // `docs/` pages are run by the interop job, so their code is its own source.
      const info = match[1].includes(" ") || !where.startsWith("docs/") ? match[1] : `${match[1]} ${where}`;
      html += sample(lines.slice(i + 1, end).join("\n") + "\n", info, `${where}:${i + 1}`);
      i = end + 1;
    } else if ((match = line.match(/^(#+) (.*)$/))) {
      if (match[1].length === 1) title = match[2];
      else {
        const id = slug(match[2]);
        if (match[1].length === 2) headings.push({ id, text: inline(match[2]) });
        html += `<h${match[1].length} id="${id}"><a href="#${id}">${inline(match[2])}</a></h${match[1].length}>`;
      }
      i++;
    } else if (line.startsWith("|")) {
      const rows = [];
      while (lines[i]?.startsWith("|")) rows.push(cells(lines[i++]));
      const [head, , ...body] = rows;
      const labels = head.map((cell) => cell.replace(/<[^>]+>/g, ""));
      html += `<div class="table"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${body
        .map((row) => `<tr>${row.map((c, n) => `<td data-label="${escape(labels[n])}">${c}</td>`).join("")}</tr>`)
        .join("")}</tbody></table></div>`;
    } else if (/^(-|\d+\.) /.test(line)) {
      const tag = line.startsWith("-") ? "ul" : "ol";
      const items = [];
      while (i < lines.length && /^(-|\d+\.) |^ {2,}\S/.test(lines[i])) {
        if (/^(-|\d+\.) /.test(lines[i])) items.push(lines[i].replace(/^(-|\d+\.) /, ""));
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      html += `<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</${tag}>`;
    } else {
      const start = i;
      while (i < lines.length && lines[i].trim() !== "" && !/^(#+ |```|\||- )/.test(lines[i])) i++;
      if (i === start) throw new Error(`${where}:${i + 1}: cannot read this line`);
      html += `<p>${inline(lines.slice(start, i).join(" "))}</p>`;
    }
  }
  return { title, headings, html };
}

// ---- pages -------------------------------------------------------------------

const DOCS = [
  ["getting-started", "Getting started", "From an empty directory to an answered query."],
  ["how-it-works", "How it works", "What the compiler reads, and what the engine does with a request."],
  ["schema", "Types and fields", "Objects, inputs, enums, interfaces, unions, scalars and who may read them."],
  ["recipes", "Recipes", "Loaders, pages, deferred fields, subscriptions, uploads, filters, tests."],
  ["client", "Typed client", "gqlgen reads your operations and writes the iyi that runs them."],
  ["transports", "Transports", "HTTP, WebSocket, server-sent events, and one of your own."],
  ["relay-and-apollo", "Relay and Apollo", "The network layer each of them needs."],
  ["reference", "Reference", "Modules, macros, options and the gqlgen command line."],
  ["limits", "Limits", "What it does not do, and what iyi does not allow yet."],
  ["faq", "Questions", "Short answers."],
];
const SOURCES = { "relay-and-apollo": "docs/relay-and-apollo.md" };

const versions = JSON.parse(read("interop/package.json")).dependencies;
const mark = readFileSync(join(site, "assets/mark.svg"), "utf8").replace(/\s*\n\s*/g, "");

function fill(template, values) {
  return template.replace(/\{\{([\w:@/.-]+)\}\}/g, (whole, name) => {
    if (name.startsWith("npm:")) return versions[name.slice(4)] ?? (problems.push(`no npm package ${name}`), whole);
    return values[name] ?? (problems.push(`no value for ${whole}`), whole);
  });
}

// ---- figures, drawn from the files they show -----------------------------------

const indentOf = (line) => line.length - line.trimStart().length;

// The lines of *source* from the one that starts with *from* to the `end` or `}` that closes it.
function block(source, from) {
  const file = read(source).split("\n");
  const at = file.findIndex((line) => line.startsWith(from));
  if (at < 0) return problems.push(`${source}: no line starts with ${from}`), [];
  const to = file.findIndex((line, i) => i > at && /^(end|\})$/.test(line));
  return file.slice(at, to + 1);
}

// What each declaration of a class covers: { name, from, to }. The type itself has no name.
function declarations(lines) {
  const found = [];
  lines.forEach((line, i) => {
    const field = line.match(/^\s+field (\w+)/);
    if (/^\s+graphql_type/.test(line)) found.push({ name: "", from: i, to: i });
    else if (field) found.push({ name: field[1], from: i, to: i });
    else if (/^\s+@\[Field/.test(line)) {
      const to = lines.findIndex((other, n) => n > i && other.trim() === "end" && indentOf(other) === indentOf(line));
      found.push({ name: lines[i + 1].match(/def (\w+)/)[1], from: i, to });
    }
  });
  return found;
}

// The same for the printed type. A description belongs to what it is above.
function fields(lines) {
  const found = [];
  lines.forEach((line, i) => {
    const name = /^type /.test(line) ? "" : line.match(/^  (\w+)[(:]/)?.[1];
    if (name !== undefined) found.push({ name, from: lines[i - 1]?.trim().startsWith('"""') ? i - 1 : i, to: i });
  });
  return found;
}

const round = (n) => Math.round(n * 10) / 10;

// A band from one edge to another, in a box 100 wide.
const band = (x1, a, b, x2, c, d) => {
  const mid = (x1 + x2) / 2;
  return `M${x1} ${round(a)}C${mid} ${round(a)} ${mid} ${round(c)} ${x2} ${round(c)}V${round(d)}C${mid} ${round(d)} ${mid} ${round(b)} ${x1} ${round(b)}Z`;
};

// Two listings and a band from each part of the first to what it becomes in the second.
// `kind` says which side is GraphQL: "out" is the second, "in" the first.
function joined({ kind, left, right, links }) {
  const gap = 40;
  const top = (side, line) => side.top + line * side.height;
  const height = Math.max(...[left, right].map((side) => top(side, side.lines.length))) + gap;
  const bands = links.map(({ name, from, to }) => {
    const [a, b, c, d] = [top(left, from.from), top(left, from.to + 1), top(right, to.from), top(right, to.to + 1)];
    const bend = kind === "out" ? 72 : 0;
    const end = kind === "out" ? 100 : 28;
    const path = band(bend, a + 1, b - 1, end, c + 1, d - 1);
    const straight = kind === "out" ? `M0 ${a + 1}H${bend}V${b - 1}H0Z` : `M${end} ${c + 1}H100V${d - 1}H${end}Z`;
    return `<path data-k="${name}" d="${path}${straight}"/>`;
  }).join("");
  const list = (side, mine) => side.lines.map((line, i) => {
    const link = links.find((each) => i >= each[mine].from && i <= each[mine].to);
    const made = link && i === link[mine].to && mine === "from"
      ? `<span class="made">${right.lines.slice(link.to.from, link.to.to + 1).map((each) => `<span class="l">${paint(each.trim(), right.lang)}</span>`).join("")}</span>`
      : "";
    return `<span class="l"${link ? ` data-k="${link.name}"` : ""}>${paint(line, side.lang)}</span>${made}`;
  }).join("");
  const pre = (side, mine) => `<div class="side ${mine}" style="padding-top:${side.top}px;--line:${side.height}px"><pre tabindex="0"><code>${list(side, mine)}</code></pre></div>`;
  const file = (side) => `<a href="${GITHUB}/blob/main/${side.source}">${side.source}</a>`;
  return `<figure class="join ${kind}" style="--height:${height}px"><svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade-${kind}" gradientUnits="userSpaceOnUse" x1="0" x2="100"><stop class="a"/><stop class="b" offset="1"/></linearGradient></defs><g fill="url(#fade-${kind})">${bands}</g></svg>${pre(left, "from")}${pre(right, "to")}<figcaption>${file(left)} ${file(right)}</figcaption></figure>`;
}

function classToType() {
  const source = "examples/blog/posts.iyi";
  const lines = [...block(source, "pub struct Post"), "", ...block(source, "impl Node for Post")];
  const printed = "examples/blog/schema.graphql";
  const type = ['"""A blog post"""', ...block(printed, "type Post implements Node {")];
  check(type.join("\n"), printed, "the class and its type");
  const from = declarations(lines);
  const to = fields(type);
  const links = to.map((each) => ({ name: each.name || "type", to: each, from: from.find((one) => one.name === each.name) }));
  if (links.some((link) => !link.from) || from.length !== to.length) {
    problems.push(`${source} and ${printed}: Post does not match field for field`);
    return "";
  }
  return joined({ kind: "out", left: { source, lines, lang: "iyi", top: 24, height: 20 }, right: { source: printed, lines: type, lang: "graphql", top: 84, height: 46 }, links });
}

function queryToStruct() {
  const source = "examples/blog/ops.graphql";
  const made = "examples/blog/gen/ops.iyi";
  const lines = block(source, "query Article");
  const structs = [
    ["pub struct ArticleQuery", "# ...", "  getter id : ID"],
    ["pub struct ArticleData", "  graphql_data", "  field post : ArticleDataPost?"],
    ["pub struct ArticleDataPost", "  field title : String", "  getter readers : ArticleDataPostReaders?", "  getter comments : ArticleDataPostComments?"],
    ["pub struct ArticleDataPostReaders", "  graphql_data", "  field readers : Int32"],
    ["pub struct ArticleDataPostComments", "  graphql_data", "  field comments : Array(String)"],
  ];
  structs.forEach((each) => check(each.join("\n"), made, "the query and its structs"));
  const right = structs.flatMap((each, i) => (i ? ["", ...each] : each));
  const at = (list, text) => {
    const i = list.findIndex((line) => line.trim().startsWith(text));
    if (i < 0) problems.push(`the query and its structs: no line ${text}`);
    return i;
  };
  const link = (name, text, long, into) => ({ name, from: { from: at(lines, text), to: at(lines, text) + long - 1 }, to: { from: at(right, into), to: at(right, into) } });
  const links = [
    link("id", "query Article", 1, "getter id"),
    link("post", "post(id", 1, "field post"),
    link("title", "title", 1, "field title"),
    link("readers", '... @defer(label: "readers")', 3, "getter readers"),
    link("comments", '... @defer(label: "comments")', 3, "getter comments"),
  ];
  return joined({ kind: "in", left: { source, lines, lang: "graphql", top: 80, height: 36 }, right: { source: made, lines: right, lang: "iyi", top: 40, height: 25 }, links });
}

// Where each type of the blog's schema sits on the map: percent across, pixels down.
const PLACES = {
  Query: [4, 0, "schema.iyi"], Subscription: [4, 262, "schema.iyi"], Mutation: [4, 384, "schema.iyi"], NewPost: [4, 506, "schema.iyi"],
  Node: [28.5, 0], User: [28.5, 212, "users.iyi"], Post: [28.5, 412, "posts.iyi"],
  PostConnection: [54, 112], PostEdge: [79, 344], PageInfo: [79, 60],
};

function schemaMap() {
  const source = "examples/blog/schema.graphql";
  const wide = 17, title = 38, row = 27;
  const types = [...read(source).matchAll(/^(type|input|interface) (\w+)(?: implements (\w+))? \{\n([^]*?)^\}/gm)].map(([, , name, implemented, body]) => ({
    name, implemented,
    fields: [...body.matchAll(/^  (\w+)(?:\((.*)\))?: (.*)$/gm)].map(([, field, takes = "", type]) => ({ field, type, to: type.replace(/\W/g, ""), takes: [...takes.matchAll(/: \W*(\w+)/g)].map((each) => each[1]) })),
  }));
  const names = types.map((type) => type.name);
  if (names.sort().join() !== Object.keys(PLACES).sort().join()) {
    problems.push(`${source}: the map does not place its types: ${names}`);
    return "";
  }
  const paths = [];
  types.forEach(({ name, fields: rows }) => rows.forEach(({ to, takes }, i) => {
    const y = PLACES[name][1] + title + 5 + i * row;
    for (const [target, given] of [[to, false], ...takes.map((each) => [each, true])]) {
      if (!PLACES[target]) continue;
      const [x1, x2, top] = [PLACES[name][0], PLACES[target][0], PLACES[target][1]];
      const [a, b, c, d] = [y + 2, y + row - 2, top, top + title];
      const key = `data-from="${name}" data-to="${target}"`;
      if (x1 === x2) {
        const x = given ? x1 : x1 + wide;
        const out = (n) => x + (given ? -n / 2 : n);
        paths.push(`<path ${key} d="M${x} ${a}C${out(6)} ${a} ${out(6)} ${d} ${x} ${d}V${c}C${out(9)} ${c} ${out(9)} ${b} ${x} ${b}Z"/>`);
      } else paths.push(`<path ${key} d="${x1 < x2 ? band(x1 + wide, a, b, x2, c, d) : band(x1, a, b, x2 + wide, c, d)}"/>`);
    }
  }));
  const ref = (type, to) => (PLACES[to] ? type.replace(to, `<a href="#type-${to}">${to}</a>`) : type);
  const boxes = Object.keys(PLACES).map((name) => {
    const type = types.find((each) => each.name === name);
    const [x, y, file] = PLACES[name];
    const label = file ? `<a href="${GITHUB}/blob/main/examples/blog/${file}">${name}</a>` : name;
    return `<div class="box${file ? "" : " given"}" id="type-${name}" data-type="${name}" style="left:${x}%;top:${y}px"><h3>${label}${type.implemented ? ` <small>implements ${type.implemented}</small>` : ""}</h3><dl>${type.fields.map((each) => `<div><dt>${each.field}</dt><dd>${ref(each.type, each.to)}</dd></div>`).join("")}</dl></div>`;
  }).join("");
  const height = Math.max(...types.map((type) => PLACES[type.name][1] + title + 10 + type.fields.length * row));
  return `<figure class="map"><div class="ground" style="--height:${height}px"><svg viewBox="0 0 100 ${height}" preserveAspectRatio="none" aria-hidden="true">${paths.join("")}</svg>${boxes}</div><figcaption><a href="${GITHUB}/blob/main/${source}">${source}</a></figcaption></figure>`;
}

function samplesIn(html, where) {
  return html
    .replace(/<sample lang="(\w+)"(?: src="([^"]+)")?>\n?([^]*?)<\/sample>/g, (_, lang, source, code) => sample(code, `${lang} ${source ?? ""}`, where))
    .replace(/<line lang="(\w+)" src="([^"]+)">([^]*?)<\/line>/g, (_, lang, source, code) => {
      check(code, source, where);
      return `<code>${paint(code, lang)}</code>`;
    });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "docs"), { recursive: true });
cpSync(join(site, "assets"), join(out, "assets"), { recursive: true });
writeFileSync(join(out, ".nojekyll"), "");

const page = (path) => readFileSync(join(site, "pages", path), "utf8");
const index = `<ol>${DOCS.map(([name, title, about]) => `<li><a href="docs/${name}.html">${title}</a><span>${about}</span></li>`).join("")}</ol>`;

// The deferred answer the landing page plays, from its recording.
const parts = read("site/recordings/defer.txt").match(/^\{.*\}$/gm);
const post = parts.reduce((all, part) => {
  const { data, incremental = [] } = JSON.parse(part);
  return Object.assign(all, data?.post, ...incremental.map((entry) => entry.data));
}, {});
const played = { "post.title": post.title, "post.readers": String(post.readers), "post.comments": post.comments.join(" ") };
parts.forEach((part, n) => (played[`part.${n + 1}`] = sample(part, "json site/recordings/defer.txt", "defer.txt")));
for (const value of [post.title, `>${post.readers}<`, post.comments.join(" ")]) {
  if (!read("site/assets/img/defer.svg").includes(value)) problems.push(`defer.svg: does not show ${value}`);
}

const drawn = { join: classToType(), structs: queryToStruct(), map: schemaMap() };
writeFileSync(join(out, "index.html"), fill(samplesIn(page("index.html"), "pages/index.html"), { mark, index, ...played, ...drawn, base: BASE, github: GITHUB }));
writeFileSync(join(out, "card.html"), fill(page("card.html"), { mark, ...drawn }));
writeFileSync(join(out, "404.html"), fill(page("404.html"), { mark, base: BASE, github: GITHUB }));

DOCS.forEach(([name, label, about], n) => {
  const source = SOURCES[name] ?? `site/docs/${name}.md`;
  const { title, headings, html } = markdown(fill(read(source), {}), source);
  const nav = DOCS.map(([other, text]) => {
    if (other !== name) return `<li><a href="${other}.html">${text}</a></li>`;
    return `<li><a href="${other}.html" aria-current="page">${text}</a><ol>${headings.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join("")}</ol></li>`;
  }).join("");
  const next = DOCS[n + 1];
  const values = {
    mark, nav, title: inline(title), plain: title.replace(/`/g, ""), about, body: html, source, base: BASE, github: GITHUB, name,
    next: next ? `<a class="next" href="${next[0]}.html">Next: ${next[1]}</a>` : "",
  };
  writeFileSync(join(out, "docs", `${name}.html`), fill(page("doc.html"), values));
});

writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["", ...DOCS.map(([name]) => `docs/${name}.html`)].map((path) => `<url><loc>${BASE}${path}</loc></url>`).join("")}</urlset>\n`);

// ---- README.md, links and house style ------------------------------------------

markdownFences("README.md");
function markdownFences(path) {
  const text = read(path);
  for (const match of text.matchAll(/^```(.*)\n([^]*?)^```$/gm)) sample(match[2], match[1], `${path}:${text.slice(0, match.index).split("\n").length}`);
  for (const [, target] of text.matchAll(/(?:\]\(|(?:src|srcset|href)=")([^)"\s]+)/g)) {
    if (/^https?:|^#/.test(target)) {
      if (target.startsWith(BASE)) {
        const local = target.slice(BASE.length).replace(/#.*/, "");
        if (!existsSync(join(out, local || "index.html"))) problems.push(`${path}: no page ${target}`);
      }
    } else if (!existsSync(join(repo, target.replace(/#.*/, "")))) problems.push(`${path}: no file ${target}`);
  }
}

const pages = readdirSync(out, { recursive: true }).filter((path) => path.endsWith(".html"));
const built = new Map(pages.map((path) => [resolve(out, path), readFileSync(join(out, path), "utf8")]));
for (const [path, html] of built) {
  const name = relative(out, path);
  if (name === "404.html") continue;
  for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|data:|mailto:)/.test(target)) continue;
    const [file, anchor] = target.split("#");
    const to = file ? resolve(dirname(path), file.endsWith("/") ? file + "index.html" : file) : path;
    if (!existsSync(to)) problems.push(`${name}: no file ${target}`);
    else if (anchor && !built.get(to)?.includes(`id="${anchor}"`)) problems.push(`${name}: no anchor ${target}`);
  }
}
const styled = [...pages.map((path) => [path, built.get(resolve(out, path))]), ["README.md", read("README.md")]];
for (const [path, text] of styled) {
  const found = text.match(/.{0,30}[\u2013\u2014\p{Extended_Pictographic}].{0,10}/u);
  if (found) problems.push(`${path}: a dash or an emoji: ${found[0]}`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${pages.length} pages in ${relative(process.cwd(), out) || "."}`);
