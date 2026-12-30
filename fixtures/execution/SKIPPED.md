# graphql-js execution cases that are not in these fixtures

From graphql-js v17.2.0 `src/execution` (see NOTICE). Names are matched against
the fixture case names. `directives` is ported whole. `variables` and `oneof`
are ported by the coercion fixtures (`fixtures/coercion/`).

## executor

Covered by `engine.iyi` messages but not asserted by a test:

- provides error if no operation is provided
- errors if no op name is provided with multiple operations
- errors if unknown operation name is provided
- errors if empty string is provided as operation name
- resolves to an error if schema does not support operation

Argument and variable coercion (slice C, fixtures/coercion):

- reports a field argument coercion error at each response path
- uses the concrete field definition for argument defaults
- gives each list item its own field argument map
- coerces a list literal per item in each fragment variable scope
- does not include arguments that were not set
- uses a different number of max coercion errors
- uses the shared subfield collector in incremental child executors
- honors hideSuggestions for root fragment arguments
- shares the budget with incremental child executors
- uses the execution budget for fragment arguments when collecting subfields
- gives overlapping executions of the same validated arguments separate budgets

Differs on purpose: an unknown field is `Cannot query field`:

- does not include illegal fields in output

JavaScript API, promise, iterator, memoization or diagnostics behaviour:

- executes arbitrary code
- stores parallel field results in a null-prototype map by default
- stores parallel field results in the supplied result map
- provides info about current execution state
- threads root value context correctly
- nulls error subtree for promise rejection #1071
- uses the query schema for queries
- uses the subscription schema for subscriptions
- fails when an isTypeOf check is not met
- fails when coerceOutputValue of custom scalar does not return a value
- uses a custom field resolver
- uses a custom type resolver
- memoizes subfields separately for each execution
- memoizes collectSubfields results
- memoizes the absence of @stream on a field with other directives
- observes each promised item once when execution ignores @stream
- memoizes getStreamUsage results

Not ported yet: portable, left unproven:

- coerces a custom scalar literal for each field invocation

## nonnull

Argument coercion (slice C) or no root-level variants in the runner:

- succeeds when passed non-null literal value
- succeeds when passed non-null variable value
- succeeds when missing variable has default value
- field error when missing non-null arg
- field error when non-null arg provided null
- field error when non-null arg not provided variable value
- field error when non-null arg provided variable with explicit null value

Depends on JavaScript promise tick order:

- nullable and non-nullable root fields throw nested errors
- nullable and non-nullable nested fields throw nested errors

## lists

JavaScript iterables; `List(T)` and `Array(T)` are typed:

- Accepts a Set as a List value
- Accepts a Generator function as a List value
- Accepts function arguments as a List value
- Does not accept (Iterable) String-literal as a List value
- Calls iterator `return` when iteration throws
- closes the iterator when `next` throws
- drains the iterator when a null bubbles up from a non-null item
- observes a yielded promise when the next pull throws
- handles sync errors with later pending promises without calling `return`
- Handles promises from `completeValue` in AsyncIterables
- Handles rejected promises from `completeValue` in AsyncIterables
- Ignores error on return method when async iterator nulls

A `Source` cannot fail, so it cannot throw:

- Handles an AsyncGenerator function that throws
- Handles an AsyncGenerator function where an intermediate value triggers an error

Not ported yet: portable, left unproven:

- closes the list when a non-null item fails during the next pull
- Handles errors from `completeValue` in AsyncIterables
- handles mixture of sync and async errors in AsyncIterables
- Returns async iterable when list nulls

## abstract

`isTypeOf` and `resolveType` do not exist: a value carries its GraphQL type name:

- isTypeOf used to resolve runtime type for Interface
- isTypeOf can throw
- isTypeOf can return false
- isTypeOf used to resolve runtime type for Union
- resolveType can throw
- resolveType on Interface yields useful error

## mutations

JavaScript API, promise, iterator, memoization or diagnostics behaviour:

- stores serial field results in a null-prototype map by default
- stores serial field results in the supplied result map

Differs on purpose: an unknown field is `Cannot query field`:

- does not include illegal mutation fields in output

## subscribe

JavaScript API, promise, iterator, memoization or diagnostics behaviour:

- throws for legacy ExecutionArgs passed to createSourceEventStream
- throws when validateSubscriptionArgs is called with a non-subscription operation
- throws when subscribe is called with a non-subscription operation
- uses a custom default subscribeFieldResolver
- maps a source stream to response events with a custom rootSelectionSetExecutor
- throws an error if subscribe does not return an iterator

`@defer`/`@stream` on a subscription is refused by validation (slice V); the executor runs it inline:

- subscribe function returns errors with @defer
- subscribe function returns errors with @stream

A `Source` cannot fail or be reopened after it closed:

- should pass through unexpected errors thrown in subscribe
- should not trigger when subscription is already done
- should not trigger when subscription is thrown
- should pass through error thrown in source event stream

Not ported yet: portable, left unproven:

- accepts type definition with async subscribe function
- requires exactly one collected root field before subscribing
- resolves to an error if schema does not support subscriptions
- resolves to an error if variables were wrong type
- produces a payload for multiple subscribe in same subscription
- produces a payload when queried fields are async
- produces a payload when there are multiple events
- event order is correct for multiple publishes

## incremental/defer

Defer limits differ: more than 100 new defers at one object run inline:

- Delivers new defers inline above the group limit and keeps defers on list items
- Keeps the outer defer when a fragment exceeds its visit limit
- Counts each defer once per field and preserves disjoint defers

`enableEarlyExecution` and initiation order are not options here:

- Does not execute deferred fragments early when not specified
- Does execute deferred fragments early when specified
- Initiates deferred grouped field sets only if they have been released as pending
- Initiates unique deferred grouped field sets after those that are common to sibling defers

Abort signals and async-iterator cleanup; `Cancel` and a sink that leaves are tested in execution_test.iyi:

- should allow deferred execution when passed abortSignal, if not aborted
- should stop deferred execution when aborted
- should stop deferred execution when aborted mid-execution
- reports cancellation on the next pull even after cleanup has finished
- cancels pending deferred execution groups
- cancels pending deferred tasks with async child stream cleanup
- should ignore deferred payloads resolved after cancellation
- should ignore deferred errors after cancellation

Not ported yet: portable, left unproven:

- Replays cached failures in field order after independent child work succeeds
- Discards deferred descendants discovered after their parent fails while retaining a live owner
- Ignores late shared outcomes after a fragment and its descendants fail (rejectLate: ${rejectLate})
- Delivers a buffered shared value after its other fragment fails (enableEarlyExecution: ${enableEarlyExecution})
- Delivers a shared value before another fragment finishes its separate field
- Delivers shared child data when the second parent finishes before the first child
- Finishes a later shared owner without repeating data delivered after another owner failed
- Stops late initial-path completion before publishing a deferred response
- Stops late deferred payload completion after deferred null bubbling

## incremental/stream

`enableEarlyExecution` and initiation order are not options here:

- reports errors at their item positions during early execution
- closes the producer after an early non-null item fails while the next pull is pending
- Does not execute early if not specified
- Executes early if specified
- Does not execute early if not specified, when streaming from an async iterable
- Executes early if specified when streaming from an async iterable
- cancels pending items after early execution exhausts the stream source

A `Source` cannot fail, so it cannot throw:

- Handles error thrown in async iterable before initialCount is reached
- Handles error thrown in async iterable after initialCount is reached

Abort signals and async-iterator cleanup; `Cancel` and a sink that leaves are tested in execution_test.iyi:

- Does not call `return` on an exhausted sync iterator
- preserves a returned Error when completing a list row
- waits for a stream item when observing it aborts execution
- closes buffered rows when the synchronous stream source aborts execution
- finishes incremental execution once when the consumer returns after the final payload
- finishes incremental execution when the caller aborts before publication
- reads the finite synchronous source before its stream is cancelled
- waits for an outstanding stream pull and the item it yields after cancellation
- observes an item yielded after stream cancellation
- aborts a stream item when its own resolver cancels before returning
- Handles rejections in a field that returns a list of promises before initialCount is reached
- Handles rejections in a field that returns a list of promises after initialCount is reached
- Handles null returned in non-null async iterable list items after initialCount is reached
- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable does not provide a return method)
- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable provides concurrent next/return methods and has a slow return
- Returns underlying async iterables when returned generator is returned
- Awaits stream source async iterable return before iterator return settles
- Can return async iterable when underlying iterable does not have a return method
- Returns underlying async iterables when returned generator is thrown
- Returns underlying async iterables when resource is disposed before source completion
- Does not return underlying async iterables when resource is disposed after source completion
- should stop streamed execution when aborted
- cancels streaming when aborted during async iterator next
- waits for async stream source return cleanup before abort cancellation settles
- waits for async deferred nested stream item cleanup before abort cancellation settles
- cancels streaming when aborted while item promise is pending
- cancels pending stream item executors with deferred work when consumer cancels
- stops completing items when the stream queue is back-pressured and the consumer cancels
- cancels tasks and streams when aborted before initial execution finishes
- cancels async stream source cleanup when aborted before initial execution finishes
- should ignore repeated cancellation attempts during incremental execution
- cancels stream item executors with deferred work and nested streams
- stops streaming when a pending stream item resolves after cancellation

Stream batches are whatever is ready; there is no capacity setting:

- limits stream batches to the default capacity (100)

JavaScript API, promise, iterator, memoization or diagnostics behaviour:

- preserves the stream directive error if acquiring the unused iterator throws
- acquires a nested async iterator when its row is discarded
- reports an iterator acquisition error at its row and delivers the next row
- starts completing each initial item before reading the next
- reports a non-iterable value at its row
- Can stream multi-dimensional lists from async iterable
- Can handle concurrent calls to .next() without waiting
- Drains sync iterators with later promises when null bubbles past the stream
- Returns iterator and ignores errors when stream payloads are filtered
- Can @defer fields that are resolved after async iterable is complete
- Can @defer fields that are resolved before async iterable is complete

Not ported yet: portable, left unproven:

- reports errors at their item positions during lazy execution
- delivers ready eager items together while a later item is pending
- closes an unused async source when stream setup fails
- reports an error reached in the initial payload
- reports an error reached in a subsequent payload
- Handles errors thrown by completeValue after initialCount is reached
- Stops late stream item completion after item null bubbling
- Cancels async stream items when null bubbles past the stream
- Releases a buffered shared stream after its other fragment fails
- Starts a shared stream before another fragment finishes its separate field
- Does not publish a shared stream when its remaining fragment replays a failure
- Re-promotes a completed stream when a slower sibling defer resolves later
- Returns payloads in correct order when parent deferred fragment resolves slower than stream

## legacyIncremental/legacy-defer

Defer limits differ: more than 100 new defers at one object run inline:

- Shares the group limit across copies of the same field

`enableEarlyExecution` and initiation order are not options here:

- Does not execute deferred fragments early when not specified
- Does execute deferred fragments early when specified
- Initiates deferred grouped field sets only if they have been released as pending
- Initiates unique deferred grouped field sets together with those that are common to sibling defers

Abort signals and async-iterator cleanup; `Cancel` and a sink that leaves are tested in execution_test.iyi:

- should allow deferred execution when passed abortSignal, if not aborted
- should stop deferred execution when aborted
- should stop deferred execution when aborted mid-execution
- reports cancellation on the next pull even after cleanup has finished
- cancels pending deferred execution groups
- cancels pending deferred tasks with async child stream cleanup
- should ignore deferred payloads resolved after cancellation
- should ignore deferred errors after cancellation

Not ported yet: portable, left unproven:

- Stops late initial-path completion before publishing a deferred response
- Stops late deferred payload completion after deferred null bubbling

## legacyIncremental/legacy-stream

`enableEarlyExecution` and initiation order are not options here:

- reports errors at their item positions during early execution
- Does not execute early if not specified
- Executes early if specified
- Does not execute early if not specified, when streaming from an async iterable
- Executes early if specified when streaming from an async iterable

A `Source` cannot fail, so it cannot throw:

- Handles error thrown in async iterable before initialCount is reached
- Handles error thrown in async iterable after initialCount is reached

Abort signals and async-iterator cleanup; `Cancel` and a sink that leaves are tested in execution_test.iyi:

- finishes incremental execution once when the consumer returns after the final payload
- finishes incremental execution when the caller aborts before publication
- Handles rejections in a field that returns a list of promises before initialCount is reached
- Handles rejections in a field that returns a list of promises after initialCount is reached
- Handles null returned in non-null list items after initialCount is reached
- Handles null returned in non-null async iterable list items after initialCount is reached
- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable does not provide a return method)
- Handles async errors thrown by completeValue after initialCount is reached from async iterable for a non-nullable list when the async iterable provides concurrent next/return methods and has a slow return
- Returns underlying async iterables when returned generator is returned
- Awaits stream source async iterable return before iterator return settles
- Can return async iterable when underlying iterable does not have a return method
- Returns underlying async iterables when returned generator is thrown
- Returns underlying async iterables when resource is disposed before source completion
- Does not return underlying async iterables when resource is disposed after source completion
- reads the finite synchronous source before its stream is cancelled
- should stop streamed execution when aborted
- cancels streaming when aborted during async iterator next
- waits for async stream source return cleanup before abort cancellation settles
- waits for async deferred nested stream item cleanup before abort cancellation settles
- cancels streaming when aborted while item promise is pending
- cancels pending stream item executors with deferred work when consumer cancels
- stops completing items when the stream queue is back-pressured and the consumer cancels
- cancels tasks and streams when aborted before initial execution finishes
- cancels async stream source cleanup when aborted before initial execution finishes
- should ignore repeated cancellation attempts during incremental execution
- cancels stream item executors with deferred work and nested streams
- stops streaming when a pending stream item resolves after cancellation

Stream batches are whatever is ready; there is no capacity setting:

- limits stream batches to the default capacity (100)

JavaScript API, promise, iterator, memoization or diagnostics behaviour:

- Can handle concurrent calls to .next() without waiting
- Returns iterator and ignores errors when stream payloads are filtered
- Can @defer fields that are resolved after async iterable is complete
- Can @defer fields that are resolved before async iterable is complete

Not ported yet: portable, left unproven:

- reports errors at their item positions during lazy execution
- delivers ready eager items together while a later item is pending
- reports an error reached in the initial payload
- reports an error reached in a subsequent payload
- Handles errors thrown by completeValue after initialCount is reached
- Stops late stream item completion after item null bubbling
- Handles async errors thrown by completeValue after initialCount is reached for a non-nullable list
- Handles nested async errors thrown by completeValue after initialCount is reached for a non-nullable list
- Handles async errors thrown by completeValue after initialCount is reached from async generator for a non-nullable list
- Cancels async stream items when null bubbles past the stream
- Re-promotes a completed stream when a slower sibling defer resolves later
- Returns payloads in correct order when parent deferred fragment resolves slower than stream
