import type { ReadonlyRecord } from 'ts-type-forge';
import { expectType } from '../expect-type.mjs';
import type { Exact } from './exact.mjs';
import { pickExact } from './pick-exact.mjs';

type WithX = Readonly<{ x: number }>;

test('pickExact copies the listed keys and nothing else', () => {
  const xy = { x: 1, y: 2 } as const;

  // A value may have properties its type does not name.
  const withX: WithX = xy;

  const exact = pickExact(withX, ['x']);

  expectType<typeof exact, Exact<Pick<WithX, 'x'>>>('=');

  assert.deepStrictEqual(Object.keys(exact), ['x']);

  assert.isTrue(exact.x === 1);
});

test('pickExact makes an inherited property own', () => {
  class WithGetter {
    readonly #x = 1;

    get x(): number {
      return this.#x;
    }
  }

  const withGetter: WithX = new WithGetter();

  assert.isFalse(Object.hasOwn(withGetter, 'x'));

  const exact = pickExact(withGetter, ['x']);

  assert.isTrue(Object.hasOwn(exact, 'x'));

  assert.isTrue(exact.x === 1);
});

test('pickExact leaves out an absent optional key', () => {
  const withOptionalA: Readonly<{ a?: number; b: string }> = {
    b: 'b',
  } as const;

  const exact = pickExact(withOptionalA, ['a', 'b']);

  assert.deepStrictEqual(Object.keys(exact), ['b']);

  assert.isFalse(Object.hasOwn(exact, 'a'));
});

test('pickExact copies `__proto__` as an own data property', () => {
  // `Object.fromEntries` defines `__proto__` as an own data property, where an
  // object literal would set the prototype.
  const withProto: ReadonlyRecord<string, number> = Object.fromEntries([
    ['__proto__', 1],
  ]);

  assert.isTrue(Object.hasOwn(withProto, '__proto__'));

  const exact = pickExact(withProto, ['__proto__']);

  assert.isTrue(Object.hasOwn(exact, '__proto__'));

  assert.isTrue(Object.getPrototypeOf(exact) === Object.prototype);
});
