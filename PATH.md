# PATH

A query typed in iyi reaches an engine built from iyi classes over real HTTP, and the answer comes back typed.

```
Run:     cd examples && iyi run path.iyi
Expect:  http 200 {"data":{"hello":"hello, ada"}}
         typed hello, ada
         PATH OK                                  (exit 0)
Miss:    iyi run path.iyi -- miss
Expect:  PATH FAILED: Cannot query field "helo" on type "Query". Did you mean "hello"?      (exit 1)
By hand: iyi run path.iyi -- serve
         curl -s localhost:4000/graphql -H 'content-type: application/json' -d '{"query":"{ hello(name: \"ada\") }"}'
```
