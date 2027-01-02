# Creating an array of a given length

How fast the ways to create an array of `n` elements are on V8, and which one
to write. Measured on 2 January 2027 with Node.js 26.13.1 (V8 14.6), 24.24.0
(V8 13.6) and 22.24.0 (V8 12.4), on one Linux x64 cloud machine with 4 cores.

## What to write

| You want                       | Write                                                                 |
| ------------------------------ | --------------------------------------------------------------------- |
| `n` zeros                      | `Arr.zeros(n)`                                                        |
| `n` times the same value       | `Arr.create(n, value)`                                                |
| `0, 1, …, n - 1`               | `Arr.seq(n)`                                                          |
| `start, …, end - 1`, or a step | `Arr.range(start, end, step)`                                         |
| A new value per element        | `Array.from({ length: n }, (_, i) => f(i))`                           |
| The same without this library  | `new Array(n).fill(value)`, and a `for` loop over its indices for `i` |

- **Do not pass a function that returns a constant to `Array.from`.**
  `Array.from({ length: n }, () => 0)` takes 9 times as long as
  `new Array(n).fill(0)` at 10 elements and 37 times as long at 1,000. It calls
  the function once per element, and `fill` calls nothing.
- **`Array.from({ length: n }).fill(0)` is no better.** The slow part is
  `Array.from` reading `n` elements from an object that is not an array.
- **`fill` stores one reference.** Every element of
  `new Array(n).fill({ id: 1 })` and of `Arr.create(n, { id: 1 })` is the same
  object. Where each element needs its own, use `Array.from` with a function.
- **In most code none of this shows.** At 10 elements the slowest form here
  takes 0.7 µs. It counts in a library, in a loop, and for a length that grows
  with the input.

## Measurements

Microseconds per array, the lower the better. Each figure is the median of three
processes, each reporting the median of nine samples after a warm-up.

### One value, `0`

Node.js 26:

| Form                                 | n = 10 | n = 100 | n = 1,000 | n = 100,000 |
| ------------------------------------ | ------ | ------- | --------- | ----------- |
| `Array.from({ length: n }, () => v)` | 0.591  | 4.44    | 44.4      | 4,186       |
| `Array.from({ length: n }).fill(v)`  | 0.740  | 4.24    | 40.7      | 3,973       |
| `Array.from(new Array(n), () => v)`  | 0.510  | 3.31    | 26.8      | 3,370       |
| `push loop`                          | 0.039  | 0.413   | 3.53      | 640         |
| `new Array(n).fill(v)`               | 0.064  | 0.191   | 1.19      | 143         |
| `index loop into new Array(n)`       | 0.027  | 0.144   | 1.09      | 124         |

n = 1,000 on each version:

| Form                                 | Node.js 26 | Node.js 24 | Node.js 22 |
| ------------------------------------ | ---------- | ---------- | ---------- |
| `Array.from({ length: n }, () => v)` | 44.4       | 41.6       | 40.1       |
| `Array.from({ length: n }).fill(v)`  | 40.7       | 37.7       | 37.4       |
| `Array.from(new Array(n), () => v)`  | 26.8       | 28.5       | 29.0       |
| `push loop`                          | 3.53       | 3.44       | 3.67       |
| `new Array(n).fill(v)`               | 1.19       | 1.45       | 1.39       |
| `index loop into new Array(n)`       | 1.09       | 1.08       | 1.35       |

`1.5`, `'a'`, an object and `undefined` in place of `0` give the same picture: at
1,000 elements `Array.from` with a function takes 39 to 48 µs, and `fill` 1.4 to
1.8 µs.

An index loop is the fastest at 10 elements, by 0.03 to 0.05 µs. It leaves the
array marked as one with holes, though, which the next section is about.

### The indices, `0` to `n - 1`

Node.js 26:

| Form                                     | n = 10 | n = 100 | n = 1,000 | n = 100,000 |
| ---------------------------------------- | ------ | ------- | --------- | ----------- |
| `Array.from({ length: n }, (_, i) => i)` | 0.582  | 4.26    | 42.8      | 4,219       |
| `[...new Array(n).keys()]`               | 0.404  | 2.86    | 25.3      | 3,000       |
| `Array.from(generator)`                  | 0.508  | 2.96    | 25.2      | 3,171       |
| `push loop`                              | 0.042  | 0.446   | 3.69      | 651         |
| `new Array(n).fill(0).map((_, i) => i)`  | 0.093  | 0.397   | 2.92      | 1,046       |
| `index loop into new Array(n).fill(0)`   | 0.069  | 0.255   | 1.81      | 261         |
| `index loop into new Array(n)`           | 0.026  | 0.160   | 1.26      | 177         |

n = 1,000 on each version:

| Form                                     | Node.js 26 | Node.js 24 | Node.js 22 |
| ---------------------------------------- | ---------- | ---------- | ---------- |
| `Array.from({ length: n }, (_, i) => i)` | 42.8       | 41.7       | 39.7       |
| `[...new Array(n).keys()]`               | 25.3       | 24.5       | 24.6       |
| `Array.from(generator)`                  | 25.2       | 30.3       | 28.9       |
| `push loop`                              | 3.69       | 3.62       | 3.63       |
| `new Array(n).fill(0).map((_, i) => i)`  | 2.92       | 3.51       | 3.71       |
| `index loop into new Array(n).fill(0)`   | 1.81       | 2.14       | 2.40       |
| `index loop into new Array(n)`           | 1.26       | 1.20       | 1.53       |

### A new object per element

On Node.js 26, against a `push` loop that makes the same objects:

| Form                                           | n = 10 | n = 100 | n = 1,000 | n = 100,000 |
| ---------------------------------------------- | ------ | ------- | --------- | ----------- |
| `Array.from({ length: n }, (_, i) => ({ i }))` | 0.764  | 5.09    | 45.1      | 5,612       |
| `push loop`                                    | 0.092  | 0.780   | 11.3      | 1,543       |

Here `Array.from` is the clearest way to write it, and most code should. A loop is
worth its lines only where a profile shows this call.

## Arrays with holes

V8 records for every array whether it may have holes (`HOLEY`) or has none
(`PACKED`), and what its elements are: small integers (`SMI`), doubles or anything
else. `new Array(n)` starts as `HOLEY_SMI`, and an array never goes back from
`HOLEY` to `PACKED` by having its elements assigned one by one. `fill` over the
whole array is the exception: on Node.js 24 and 26 it leaves the array `PACKED`.

| The array made by                              | Node.js 24 and 26 | Node.js 22   |
| ---------------------------------------------- | ----------------- | ------------ |
| `new Array(n).fill(0)`                         | `PACKED_SMI`      | `HOLEY_SMI`  |
| An index loop into `new Array(n)`              | `HOLEY_SMI`       | `HOLEY_SMI`  |
| A `push` loop, or `Array.from` with a function | `PACKED_SMI`      | `PACKED_SMI` |

Reading a `HOLEY` array costs more, because each element read has to be checked.
Microseconds to read 10,000 small integers, `HOLEY` against `PACKED`:

| Read by            | Node.js 26 | Node.js 24 | Node.js 22 |
| ------------------ | ---------- | ---------- | ---------- |
| `xs[i]` in a loop  | 9.4 / 5.9  | 7.4 / 6.0  | 8.8 / 7.3  |
| `for (const x of)` | 11.3 / 7.5 | 10.7 / 8.9 | 10.6 / 8.8 |
| `[...xs]`          | 17.1 / 7.7 | 18.5 / 9.0 | 15.8 / 7.1 |

`map`, `forEach` and `includes` differed by 15% or less, and `reduce` only on
Node.js 22, by 24%.

This is why `Arr.seq` fills the array before it writes the indices. The fill costs
about 0.1 µs at 100 elements on Node.js 26, which one `[...xs]` or three loops over
the result win back. On Node.js 22 the array stays `HOLEY` all the same, so there
the library trades a slower read for the faster creation: an array made by
`Array.from` was `PACKED`. For 1,000 elements the creation saves about 38 µs, and
each read of the result loses less than 1 µs (µs on Node.js 22, for an array made by
`fill` against one made by `Array.from`):

| Read 1,000 elements by | Made by `fill` | Made by `Array.from` |
| ---------------------- | -------------- | -------------------- |
| `xs[i]` in a loop      | 1.00           | 0.76                 |
| `for (const x of)`     | 1.12           | 1.04                 |
| `[...xs]`              | 1.44           | 0.67                 |

## Memory

Per element kept, on Node.js 26:

| `n`     | `new Array(n).fill(0)` | `Array.from({ length: n }, () => 0)` | `push` loop |
| ------- | ---------------------- | ------------------------------------ | ----------- |
| 10      | 12.8 B                 | 12.8 B                               | 18.4 B      |
| 1,000   | 8.0 B                  | 8.0 B                                | 10.4 B      |
| 100,000 | 8.0 B                  | 8.0 B                                | 9.2 B       |

A `push` loop grows the array as it goes, so it ends with slots it does not use.

## Above 33,554,432 elements

`new Array(n)` allocates consecutive slots up to 2^25 (33,554,432) elements. One
more, and it starts as a hash table, which makes `fill` lose its lead. Creating
40,000,000 zeros once:

| Form                                 | Node.js 26    | Node.js 24    | Node.js 22          |
| ------------------------------------ | ------------- | ------------- | ------------------- |
| `Array.from({ length: n }, () => 0)` | 3.5 s, 674 MB | 3.4 s, 677 MB | 3.4 s, 670 MB       |
| `new Array(n).fill(0)`               | 3.4 s, 666 MB | 3.5 s, 669 MB | **7.4 s, 3,077 MB** |
| `push` loop                          | 0.8 s, 900 MB | 1.1 s, 457 MB | 0.9 s, 718 MB       |

The memory is that of the whole process. At exactly 33,554,432 elements `fill`
takes 0.14 s, and `Array.from` 1.5 s.

## What this library does

`Arr.zeros`, `Arr.create` (`Arr.newArray`), `Arr.seq` and the buffers of
`createQueue` and `createStack` are made by `new Array(n).fill(value)`, in
`src/filled-array-impl.mts`. That function goes back to
`Array.from({ length: n }, () => value)` in two cases:

- above 2^25 elements, where `fill` can be the slower one;
- for a length `new Array` throws on (negative, fractional, `NaN`), which the
  parameter types refuse. `Array.from` reads such a length as `0` or rounds it
  down, and the functions above keep doing so.

`Arr.range` pushes in a plain loop instead of collecting a generator.

Microseconds per call, before and after the change, on Node.js 26:

| Call                                  | Before | After | Times as fast |
| ------------------------------------- | ------ | ----- | ------------- |
| `Arr.zeros(10)`                       | 0.579  | 0.063 | 9             |
| `Arr.zeros(1000)`                     | 43.5   | 1.25  | 35            |
| `Arr.zeros(100_000)`                  | 4,435  | 295   | 15            |
| `Arr.create(1000, 'a')`               | 42.5   | 1.51  | 28            |
| `Arr.seq(10)`                         | 0.578  | 0.066 | 9             |
| `Arr.seq(1000)`                       | 44.1   | 1.66  | 27            |
| `Arr.range(0, 200)`                   | 7.22   | 2.25  | 3             |
| `createQueue()`                       | 0.636  | 0.071 | 9             |
| `createQueue()`, then 1,000 `enqueue` | 144    | 52.5  | 3             |
| `createStack()`                       | 0.645  | 0.071 | 9             |
| `createStack()`, then 1,000 `push`    | 142    | 47.7  | 3             |

## Lint rules

`new Array(n)` is banned by many configurations, `eslint-config-typed` among
them (`unicorn/no-new-array`, `no-restricted-syntax`), since an array with holes
is easy to misuse. Keep the rule, and let `Arr.zeros` and `Arr.create` hold the
constructor for you. The messages of these rules suggest `Array.from`, which is
right for a new value per element and slow for one value.

## Limits of these figures

- One machine. Compare the forms with each other, and do not carry the absolute
  times over to another computer.
- V8 alone: not measured in Firefox or Safari.
- A loop around one call. In a program the garbage collector and the other types
  the same code has seen move the figures.

## Measure it yourself

This script covers the section "Measurements". Save it as
`array-initialization.mjs`, and run
`node --allow-natives-syntax array-initialization.mjs zero 'new Array(n).fill(v)' 1000`.
The first argument is a key of `groups`, the second a form in it, the third `n`.
Run each form in a process of its own: what one form does to the optimizer
changes the next.

The other tables came from the same timing loop around another function: one that
reads an array of 10,000 elements made `HOLEY` or `PACKED` beforehand, or of 1,000
made by `fill` or by `Array.from`, and one that calls the built library before and
after the change. The memory per element is the growth of
`process.memoryUsage().heapUsed` over the arrays kept, between two calls of `gc()`
(`--expose-gc`). The 40,000,000 zeros were created once in a fresh process.

```js
// node --allow-natives-syntax array-initialization.mjs <group> <form> <n>
import { runInThisContext } from 'node:vm';

const constant = (value) => ({
    'Array.from({ length: n }, () => v)': (n) =>
        Array.from({ length: n }, () => value),
    'Array.from({ length: n }).fill(v)': (n) =>
        Array.from({ length: n }).fill(value),
    'Array.from(new Array(n), () => v)': (n) =>
        Array.from(new Array(n), () => value),
    'push loop': (n) => {
        const xs = [];
        for (let i = 0; i < n; i++) xs.push(value);
        return xs;
    },
    'index loop into new Array(n)': (n) => {
        const xs = new Array(n);
        for (let i = 0; i < n; i++) xs[i] = value;
        return xs;
    },
    'new Array(n).fill(v)': (n) => new Array(n).fill(value),
});

function* indices(n) {
    for (let i = 0; i < n; i++) yield i;
}

const groups = {
    zero: constant(0),
    double: constant(1.5),
    string: constant('a'),
    object: constant({ id: 1 }),
    undefined: constant(undefined),
    sequence: {
        'Array.from({ length: n }, (_, i) => i)': (n) =>
            Array.from({ length: n }, (_, i) => i),
        'Array.from(generator)': (n) => Array.from(indices(n)),
        '[...new Array(n).keys()]': (n) => [...new Array(n).keys()],
        'new Array(n).fill(0).map((_, i) => i)': (n) =>
            new Array(n).fill(0).map((_, i) => i),
        'push loop': (n) => {
            const xs = [];
            for (let i = 0; i < n; i++) xs.push(i);
            return xs;
        },
        'index loop into new Array(n)': (n) => {
            const xs = new Array(n);
            for (let i = 0; i < n; i++) xs[i] = i;
            return xs;
        },
        'index loop into new Array(n).fill(0)': (n) => {
            const xs = new Array(n).fill(0);
            for (let i = 0; i < n; i++) xs[i] = i;
            return xs;
        },
    },
    mapped: {
        'Array.from({ length: n }, (_, i) => ({ i }))': (n) =>
            Array.from({ length: n }, (_, i) => ({ i })),
        'push loop': (n) => {
            const xs = [];
            for (let i = 0; i < n; i++) xs.push({ i });
            return xs;
        },
    },
};

const [group, form, size] = process.argv.slice(2);
const n = Number(size);
const make = groups[group]?.[form];
if (make === undefined || !Number.isInteger(n) || n < 1) {
    console.error(
        'Usage: <group> <form> <n>, n being an integer from 1, with one of:',
    );
    for (const [name, forms] of Object.entries(groups)) {
        for (const key of Object.keys(forms))
            console.error(`  ${name} '${key}'`);
    }
    process.exit(1);
}

// Kept, so that the optimizer cannot drop the arrays.
const kept = new Array(8).fill(undefined);
const run = (times) => {
    for (let i = 0; i < times; i++) kept[i & 7] = make(n);
};

run(Math.max(3, Math.min(20_000, Math.ceil(2e7 / n))));
const times = Math.ceil(5e5 / n);
const samples = Array.from({ length: 9 }, () => {
    const start = process.hrtime.bigint();
    run(times);
    return Number(process.hrtime.bigint() - start) / times / 1000;
}).sort((a, b) => a - b);

const has = (kind) =>
    runInThisContext(`(xs) => %Has${kind}Elements(xs)`)(make(n));
const kind = has('Smi') ? 'SMI' : has('Double') ? 'DOUBLE' : 'OBJECT';
console.log(
    [
        process.version,
        group,
        form,
        n,
        samples[4].toFixed(4),
        `${has('Holey') ? 'HOLEY' : 'PACKED'}_${kind}`,
    ].join('\t'),
);
```
