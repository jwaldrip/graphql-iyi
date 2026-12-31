# The website

```sh
node site/build.mjs                     # writes site/_site, and fails on a sample that is not in its file
site/samples/record.sh site/recordings  # runs the quoted programs again and records what they print
```

- `pages/` holds the landing page and the page the documentation is set in.
- `docs/` holds the documentation. [`docs/relay-and-apollo.md`](../docs/relay-and-apollo.md) is set the same way.
- `samples/` holds programs written for the site. The rest are quoted from `examples/`, `probes/` and `interop/`.
- A code block names its file after the language: ` ```iyi examples/typed.iyi `. Lines are left out with a line that is only `...`.

Paper is iyi and pink is GraphQL. `build.mjs` draws the bands and the map from `examples/blog`, and fails when a class and its type, or the map and the schema, no longer match.

`assets/img/card.png` is the share card and the picture at the top of the main README. It is a screenshot of `_site/card.html` in a 1200 by 630 window at twice the scale.

The mark is [`assets/mark.svg`](assets/mark.svg): iyi's three letters as a graph, one field here and one still to come.

Recursive is used under the [SIL Open Font License](https://openfontlicense.org).
