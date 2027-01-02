---
'ts-data-forge': patch
'ts-std-forge': patch
---

Create arrays of one value with `fill` instead of calling a function per element. `Arr.zeros`, `Arr.create` / `Arr.newArray` and `SafeArray.create` are about 9 times as fast at 10 elements and 30 times at 1,000, and `Arr.seq` nearly so. An empty `createQueue` or `createStack` is made 9 times as fast, and one that grows to 1,000 elements 3 times. `Arr.range` is about 3 times as fast at 200 elements.

The arrays hold the same elements as before. On Node.js 22 V8 takes those made by `Arr.zeros`, `Arr.create`, `Arr.seq` and `SafeArray.create` for arrays that may have holes, so that a loop over one can take up to a third longer than before and `[...xs]` twice as long. On Node.js 24 and 26 reading them costs the same.
