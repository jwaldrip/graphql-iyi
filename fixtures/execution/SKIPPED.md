# graphql-js execution cases with no fixture of their name

From graphql-js v17.2.0 `src/execution` (see NOTICE). Every other `it` of the
files below is a fixture case here; `directives` and `nonnull` are whole.
`variables` and `oneof` are ported by the coercion fixtures
(`fixtures/coercion/`). Each reason was written after reading the case.


## executor

Covered by a test in `execution_test.iyi` rather than a fixture:

- coerces a custom scalar literal for each field invocation
- provides error if no operation is provided
- errors if no op name is provided with multiple operations
- errors if unknown operation name is provided
- errors if empty string is provided as operation name
- resolves to an error if schema does not support operation

A JavaScript value or collection with no iyi counterpart:

- gives each list item its own field argument map

Fragment arguments (`experimentalFragmentArguments`) are not in the specification and the parser does not take them:

- coerces a list literal per item in each fragment variable scope
- honors hideSuggestions for root fragment arguments
- uses the execution budget for fragment arguments when collecting subfields

The prototype or identity of the JavaScript result object:

- stores parallel field results in a null-prototype map by default
- stores parallel field results in the supplied result map

An execution option or argument of graphql-js that does not exist here:

- provides info about current execution state
- uses a custom field resolver
- uses a custom type resolver
- uses a different number of max coercion errors

Covered by every fixture: the root value is the root object itself:

- threads root value context correctly

Ported as `nulls error subtree for promise rejection`:

- nulls error subtree for promise rejection #1071

Every query fixture:

- uses the query schema for queries

Every case in `subscribe.json`:

- uses the subscription schema for subscriptions

`Cannot query field` is answered for an unknown field, on purpose; graphql-js leaves it out:

- does not include illegal fields in output

There is no `isTypeOf` or `resolveType`: a value carries its GraphQL type name. The selection by runtime type is in `abstract.json` and `union-interface.json`:

- fails when an isTypeOf check is not met

Needs a resolver to return a value of the wrong kind (not a list, not a string), which the compiler refuses:

- fails when coerceOutputValue of custom scalar does not return a value

Internal memoization, collector or budget plumbing of the graphql-js implementation, not behaviour of a response:

- uses the shared subfield collector in incremental child executors
- memoizes subfields separately for each execution
- memoizes collectSubfields results
- memoizes the absence of @stream on a field with other directives
- observes each promised item once when execution ignores @stream
- memoizes getStreamUsage results
- shares the budget with incremental child executors
- gives overlapping executions of the same validated arguments separate budgets

## lists

A JavaScript value or collection with no iyi counterpart:

- Accepts a Set as a List value
- Accepts a Generator function as a List value
- Accepts function arguments as a List value

Needs a resolver to return a value of the wrong kind (not a list, not a string), which the compiler refuses:

- Does not accept (Iterable) String-literal as a List value
- Handles an AsyncGenerator function where an intermediate value triggers an error
- Handles errors from `completeValue` in AsyncIterables

How a JavaScript iterator is pulled, closed or observed. A list is an `Array` or `List`, already whole, or a `Source`:

- Calls iterator `return` when iteration throws
- closes the iterator when `next` throws
- drains the iterator when a null bubbles up from a non-null item
- observes a yielded promise when the next pull throws
- handles sync errors with later pending promises without calling `return`
- Ignores error on return method when async iterator nulls

## abstract

There is no `isTypeOf` or `resolveType`: a value carries its GraphQL type name. The selection by runtime type is in `abstract.json` and `union-interface.json`:

- isTypeOf used to resolve runtime type for Interface
- isTypeOf can throw
- isTypeOf can return false
- isTypeOf used to resolve runtime type for Union
- resolveType can throw
- resolveType on Interface yields useful error

## mutations

The prototype or identity of the JavaScript result object:

- stores serial field results in a null-prototype map by default
- stores serial field results in the supplied result map

`Cannot query field` is answered for an unknown field, on purpose; graphql-js leaves it out:

- does not include illegal mutation fields in output

## subscribe

An execution option or argument of graphql-js that does not exist here:

- throws for legacy ExecutionArgs passed to createSourceEventStream
- throws when validateSubscriptionArgs is called with a non-subscription operation
- throws when subscribe is called with a non-subscription operation
- uses a custom default subscribeFieldResolver
- maps a source stream to response events with a custom rootSelectionSetExecutor

Ported as the `requires exactly one collected root field` cases:

- requires exactly one collected root field before subscribing

Covered by a test in `execution_test.iyi` rather than a fixture:

- resolves to an error if schema does not support subscriptions
- resolves to an error if variables were wrong type
- produces a payload for multiple subscribe in same subscription
- should not trigger when subscription is already done
- should not trigger when subscription is thrown

Passes something that is not a document, which the compiler refuses:

- should pass through unexpected errors thrown in subscribe

Needs a resolver to return a value of the wrong kind (not a list, not a string), which the compiler refuses:

- throws an error if subscribe does not return an iterator

graphql-js refuses these when it executes. Here validation refuses them first, tested by `a subscription with @defer or @stream is refused` in `execution_test.iyi`; an executor handed an unvalidated document runs them inline:

- subscribe function returns errors with @defer
- subscribe function returns errors with @stream

## incremental/defer

graphql-js's own limits on repeated defers. Here: more than 100 new defers at one object run inline, and `Limits` bounds the operation:

- Delivers new defers inline above the group limit and keeps defers on list items
- Keeps the outer defer when a fragment exceeds its visit limit
- Counts each defer once per field and preserves disjoint defers

Covered by a test in `execution_test.iyi` rather than a fixture:

- Does not execute deferred fragments early when not specified

Needs `enableEarlyExecution`, an option this library does not have: deferred and streamed work runs after the payload before it has left:

- Does execute deferred fragments early when specified

Ported, as two cases (`resolve` and `reject`):

- Ignores late shared outcomes after a fragment and its descendants fail (rejectLate: ${rejectLate})

Ported without early execution; the other variant needs it:

- Delivers a buffered shared value after its other fragment fails (enableEarlyExecution: ${enableEarlyExecution})

`AbortSignal` and the rejected pull it causes. The counterpart is `Request#cancel`, which ends the response silently; that it stops tasks and sources is tested in `execution_test.iyi`:

- should allow deferred execution when passed abortSignal, if not aborted
- should stop deferred execution when aborted
- should stop deferred execution when aborted mid-execution
- reports cancellation on the next pull even after cleanup has finished
- cancels pending deferred execution groups
- cancels pending deferred tasks with async child stream cleanup
- should ignore deferred payloads resolved after cancellation
- should ignore deferred errors after cancellation

## incremental/stream

How a JavaScript iterator is pulled, closed or observed. A list is an `Array` or `List`, already whole, or a `Source`:

- Does not call `return` on an exhausted sync iterator
- acquires a nested async iterator when its row is discarded
- reports an iterator acquisition error at its row and delivers the next row
- starts completing each initial item before reading the next
- Drains sync iterators with later promises when null bubbles past the stream

Covered: `a stream that cannot start closes its source` in `execution_test.iyi`:

- preserves the stream directive error if acquiring the unused iterator throws

Needs `enableEarlyExecution`, an option this library does not have: deferred and streamed work runs after the payload before it has left:

- reports errors at their item positions during early execution
- closes the producer after an early non-null item fails while the next pull is pending
- Does not execute early if not specified
- Executes early if specified
- Does not execute early if not specified, when streaming from an async iterable
- Executes early if specified when streaming from an async iterable
- cancels pending items after early execution exhausts the stream source

Needs a resolver to return a value of the wrong kind (not a list, not a string), which the compiler refuses:

- reports a non-iterable value at its row
- Handles errors thrown by completeValue after initialCount is reached

`AbortSignal` and the rejected pull it causes. The counterpart is `Request#cancel`, which ends the response silently; that it stops tasks and sources is tested in `execution_test.iyi`:

- waits for a stream item when observing it aborts execution
- closes buffered rows when the synchronous stream source aborts execution
- finishes incremental execution when the caller aborts before publication
- aborts a stream item when its own resolver cancels before returning
- should stop streamed execution when aborted
- cancels streaming when aborted during async iterator next
- waits for async stream source return cleanup before abort cancellation settles
- waits for async deferred nested stream item cleanup before abort cancellation settles
- cancels streaming when aborted while item promise is pending
- cancels pending stream item executors with deferred work when consumer cancels
- cancels tasks and streams when aborted before initial execution finishes
- cancels async stream source cleanup when aborted before initial execution finishes
- should ignore repeated cancellation attempts during incremental execution
- cancels stream item executors with deferred work and nested streams
- stops streaming when a pending stream item resolves after cancellation

The async-iterator protocol of the response or the source (`next`, `return`, `throw`, `Symbol.asyncDispose`). A `Source` has `next`, `close` and `fail`, and the reader is a `Sink`; `close` on a reader that leaves is tested in `execution_test.iyi`:

- finishes incremental execution once when the consumer returns after the final payload
- reads the finite synchronous source before its stream is cancelled
- waits for an outstanding stream pull and the item it yields after cancellation
- observes an item yielded after stream cancellation
- Can handle concurrent calls to .next() without waiting
- Returns iterator and ignores errors when stream payloads are filtered
- Returns underlying async iterables when returned generator is returned
- Awaits stream source async iterable return before iterator return settles
- Can return async iterable when underlying iterable does not have a return method
- Returns underlying async iterables when returned generator is thrown
- Returns underlying async iterables when resource is disposed before source completion
- Does not return underlying async iterables when resource is disposed after source completion

Covered by a test in `execution_test.iyi` rather than a fixture:

- Can stream multi-dimensional lists from async iterable
- closes an unused async source when stream setup fails

Ported under the first of the two names; the two differ only in the iterator protocol:

- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable provides concurrent next/return methods and has a slow return 

There is no batch capacity: a payload holds whatever items are ready:

- limits stream batches to the default capacity (100)
- stops completing items when the stream queue is back-pressured and the consumer cancels

## legacyIncremental/legacy-defer

graphql-js's own limits on repeated defers. Here: more than 100 new defers at one object run inline, and `Limits` bounds the operation:

- Shares the group limit across copies of the same field

Covered by a test in `execution_test.iyi` rather than a fixture:

- Does not execute deferred fragments early when not specified

Needs `enableEarlyExecution`, an option this library does not have: deferred and streamed work runs after the payload before it has left:

- Does execute deferred fragments early when specified

`AbortSignal` and the rejected pull it causes. The counterpart is `Request#cancel`, which ends the response silently; that it stops tasks and sources is tested in `execution_test.iyi`:

- should allow deferred execution when passed abortSignal, if not aborted
- should stop deferred execution when aborted
- should stop deferred execution when aborted mid-execution
- reports cancellation on the next pull even after cleanup has finished
- cancels pending deferred execution groups
- cancels pending deferred tasks with async child stream cleanup
- should ignore deferred payloads resolved after cancellation
- should ignore deferred errors after cancellation

## legacyIncremental/legacy-stream

The async-iterator protocol of the response or the source (`next`, `return`, `throw`, `Symbol.asyncDispose`). A `Source` has `next`, `close` and `fail`, and the reader is a `Sink`; `close` on a reader that leaves is tested in `execution_test.iyi`:

- finishes incremental execution once when the consumer returns after the final payload
- Can handle concurrent calls to .next() without waiting
- Returns iterator and ignores errors when stream payloads are filtered
- Returns underlying async iterables when returned generator is returned
- Awaits stream source async iterable return before iterator return settles
- Can return async iterable when underlying iterable does not have a return method
- Returns underlying async iterables when returned generator is thrown
- Returns underlying async iterables when resource is disposed before source completion
- Does not return underlying async iterables when resource is disposed after source completion
- reads the finite synchronous source before its stream is cancelled

`AbortSignal` and the rejected pull it causes. The counterpart is `Request#cancel`, which ends the response silently; that it stops tasks and sources is tested in `execution_test.iyi`:

- finishes incremental execution when the caller aborts before publication
- should stop streamed execution when aborted
- cancels streaming when aborted during async iterator next
- waits for async stream source return cleanup before abort cancellation settles
- waits for async deferred nested stream item cleanup before abort cancellation settles
- cancels streaming when aborted while item promise is pending
- cancels pending stream item executors with deferred work when consumer cancels
- cancels tasks and streams when aborted before initial execution finishes
- cancels async stream source cleanup when aborted before initial execution finishes
- should ignore repeated cancellation attempts during incremental execution
- cancels stream item executors with deferred work and nested streams
- stops streaming when a pending stream item resolves after cancellation

Needs `enableEarlyExecution`, an option this library does not have: deferred and streamed work runs after the payload before it has left:

- reports errors at their item positions during early execution
- Does not execute early if not specified
- Executes early if specified
- Does not execute early if not specified, when streaming from an async iterable
- Executes early if specified when streaming from an async iterable

Needs a resolver to return a value of the wrong kind (not a list, not a string), which the compiler refuses:

- Handles errors thrown by completeValue after initialCount is reached

Ported under the first of the two names; the two differ only in the iterator protocol:

- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable does not provide a return method) 
- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable provides concurrent next/return methods and has a slow return 

There is no batch capacity: a payload holds whatever items are ready:

- limits stream batches to the default capacity (100)
- stops completing items when the stream queue is back-pressured and the consumer cancels
