import type { ReadonlyRecord, UnknownRecord } from 'ts-type-forge';
import { pickExact, type Exact } from '../exact/index.mjs';
import { expectType } from '../expect-type.mjs';
import { hasKey, type HasKeyReturnType } from './has-key.mjs';

type WithX = Readonly<{ x: number }>;

type WithOptionalA = Readonly<{ a?: number }>;

type WithA = Readonly<{ a: 0 }>;

type WithB = Readonly<{ b: 1 }>;

test('HasKeyReturnType adds the key to each member', () => {
  expectType<HasKeyReturnType<WithX, 'y'>, WithX & Readonly<{ y: unknown }>>(
    '=',
  );

  expectType<
    HasKeyReturnType<WithOptionalA, 'a'>,
    WithOptionalA & Readonly<{ a: number | undefined }>
  >('=');

  expectType<
    HasKeyReturnType<ReadonlyRecord<string, number>, 'a'>,
    ReadonlyRecord<string, number> & Readonly<{ a: number }>
  >('=');

  expectType<
    HasKeyReturnType<WithA | WithB, 'c'>,
    (WithA & Readonly<{ c: unknown }>) | (WithB & Readonly<{ c: unknown }>)
  >('=');

  assert.isTrue(true);
});

test('hasKey narrows where it returns true', () => {
  const xy = { x: 1, y: 2 } as const;

  // A value may have properties its type does not name.
  const withX: WithX = xy;

  if (hasKey(withX, 'y')) {
    expectType<typeof withX, WithX & Readonly<{ y: unknown }>>('=');

    assert.isTrue(withX.y === 2);
  } else {
    expectType<typeof withX, WithX>('=');

    assert.fail();
  }

  const dict: ReadonlyRecord<string, number> = { a: 1 } as const;

  if (hasKey(dict, 'a')) {
    expectType<typeof dict.a, number>('=');

    assert.isTrue(dict.a === 1);
  } else {
    assert.fail();
  }

  const record: UnknownRecord = { a: 'a', b: 'b' } as const;

  if (hasKey(record, 'a') && hasKey(record, 'b')) {
    expectType<typeof record.a, unknown>('=');

    expectType<typeof record.b, unknown>('=');

    assert.isTrue(record.a === 'a' && record.b === 'b');
  } else {
    assert.fail();
  }
});

test('hasKey removes nothing where it returns false', () => {
  // `{}` is a `WithOptionalA` with no own `a`.
  const withOptionalA: WithOptionalA = {} as const;

  if (hasKey(withOptionalA, 'a')) {
    expectType<typeof withOptionalA.a, number | undefined>('=');

    assert.fail();
  } else {
    expectType<typeof withOptionalA, WithOptionalA>('=');

    assert.isTrue(withOptionalA.a === undefined);
  }
});

test('hasKey narrows nothing for a key some member requires', () => {
  const xy = { x: 1, y: 2 } as const;

  const withX: WithX = xy;

  if (hasKey(withX, 'x')) {
    expectType<typeof withX, WithX>('=');
  } else {
    expectType<typeof withX, WithX>('=');

    assert.fail();
  }

  // Tell such a union apart by a discriminant property, or with a type guard
  // written for the union.
  const withAOrBs: readonly (WithA | WithB)[] = [{ b: 1 }] as const;

  for (const withAOrB of withAOrBs) {
    if (hasKey(withAOrB, 'a')) {
      expectType<typeof withAOrB, WithA | WithB>('=');

      assert.fail();
    } else {
      expectType<typeof withAOrB, WithA | WithB>('=');
    }
  }
});

test('hasKey narrows nothing for a key that is not one literal', () => {
  const xy = { x: 1, y: 2 } as const;

  const withX: WithX = xy;

  const keys: readonly string[] = ['y'] as const;

  for (const key of keys) {
    if (hasKey(withX, key)) {
      expectType<typeof withX, WithX>('=');
    } else {
      expectType<typeof withX, WithX>('=');

      assert.fail();
    }
  }

  const xOrY = keys.includes('y') ? 'y' : 'x';

  if (hasKey(withX, xOrY)) {
    expectType<typeof withX, WithX>('=');
  } else {
    expectType<typeof withX, WithX>('=');

    assert.fail();
  }
});

describe('hasKey on an exact value', () => {
  type ExactA = Exact<WithA>;

  type ExactB = Exact<WithB>;

  const exactAOrBs: readonly (ExactA | ExactB)[] = [
    pickExact({ a: 0 } as const, ['a']),
    pickExact({ b: 1 } as const, ['b']),
  ] as const;

  test('tells a union apart by a key, both ways', () => {
    for (const exactAOrB of exactAOrBs) {
      if (hasKey(exactAOrB, 'a')) {
        expectType<typeof exactAOrB, ExactA>('=');

        assert.strictEqual(exactAOrB.a, 0);
      } else {
        expectType<typeof exactAOrB, ExactB>('=');

        assert.strictEqual(exactAOrB.b, 1);
      }
    }
  });

  test('a key no member declares is never there', () => {
    const exactA: ExactA = pickExact({ a: 0 } as const, ['a']);

    if (hasKey(exactA, 'c')) {
      expectType<typeof exactA, never>('=');

      assert.fail();
    } else {
      expectType<typeof exactA, ExactA>('=');
    }

    // Nor a key of `Object.prototype` it does not declare: `hasKey` reads own
    // properties.
    if (hasKey(exactA, 'toString')) {
      expectType<typeof exactA, never>('=');

      assert.fail();
    } else {
      expectType<typeof exactA, ExactA>('=');

      assert.isTrue(Reflect.has(exactA, 'toString'));
    }
  });

  test('an optional key is made required where present and kept where not', () => {
    type ExactOptionalA = Exact<Readonly<{ a?: number; b: string }>>;

    const withA: Readonly<{ a?: number; b: string }> = {
      a: 0,
      b: 'b',
    } as const;

    const withoutA: Readonly<{ a?: number; b: string }> = { b: 'b' } as const;

    const exacts: readonly (ExactOptionalA | ExactB)[] = [
      pickExact(withA, ['a', 'b']),
      pickExact(withoutA, ['a', 'b']),
      pickExact({ b: 1 } as const, ['b']),
    ] as const;

    const mut_found: number[] = [];

    for (const exact of exacts) {
      if (hasKey(exact, 'a')) {
        expectType<
          typeof exact,
          ExactOptionalA & Readonly<{ a: number | undefined }>
        >('=');

        mut_found.push(0);
      } else {
        expectType<typeof exact, ExactOptionalA | ExactB>('=');

        mut_found.push(1);
      }
    }

    assert.deepStrictEqual(mut_found, [0, 1, 1]);
  });

  test('an index signature does not make its key required', () => {
    const dict: ReadonlyRecord<string, number> = { x: 1 } as const;

    const keys: readonly string[] = Object.keys(dict);

    const exactDict = pickExact(dict, keys);

    expectType<
      typeof exactDict,
      Exact<Pick<ReadonlyRecord<string, number>, string>>
    >('=');

    if (hasKey(exactDict, 'x')) {
      expectType<typeof exactDict.x, number>('=');
    } else {
      expectType<
        typeof exactDict,
        Exact<Pick<ReadonlyRecord<string, number>, string>>
      >('=');

      assert.fail();
    }
  });

  test('narrows nothing for a key that is not one literal string', () => {
    const keys: readonly ('a' | 'b')[] = ['a'] as const;

    const mut_found: string[] = [];

    for (const key of keys) {
      for (const exactAOrB of exactAOrBs) {
        if (hasKey(exactAOrB, key)) {
          expectType<typeof exactAOrB, ExactA | ExactB>('=');

          mut_found.push(key);
        } else {
          expectType<typeof exactAOrB, ExactA | ExactB>('=');
        }
      }
    }

    assert.deepStrictEqual(mut_found, ['a']);

    // `'0'` and `0` name the same property, which a type spells one way.
    const exactIndexed: Exact<Readonly<{ 0: string }>> = pickExact(
      ['s'] as const,
      [0],
    );

    if (hasKey(exactIndexed, '0')) {
      expectType<typeof exactIndexed, Exact<Readonly<{ 0: string }>>>('=');
    } else {
      expectType<typeof exactIndexed, Exact<Readonly<{ 0: string }>>>('=');

      assert.fail();
    }
  });

  test('narrows nothing for a key of `Object.prototype` a member declares', () => {
    const optionalToString: Readonly<{ toString?: () => string }> = {
      toString: () => 's',
    } as const;

    const withToString = pickExact(optionalToString, ['toString']);

    if (hasKey(withToString, 'toString')) {
      expectType<typeof withToString, typeof withToString>('=');
    } else {
      expectType<typeof withToString, typeof withToString>('=');

      assert.fail();
    }
  });

  test('takes a union with a plain record, narrowing nothing', () => {
    const mixeds: readonly (ExactA | WithB)[] = [{ b: 1 }] as const;

    for (const mixed of mixeds) {
      if (hasKey(mixed, 'a')) {
        expectType<typeof mixed, ExactA | WithB>('=');

        assert.fail();
      } else {
        expectType<typeof mixed, ExactA | WithB>('=');
      }
    }
  });
});
