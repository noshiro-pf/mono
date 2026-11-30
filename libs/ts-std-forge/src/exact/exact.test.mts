import { expectType } from '../expect-type.mjs';
import type { Exact, IsExact } from './exact.mjs';
import { pickExact } from './pick-exact.mjs';

type A = Readonly<{ a: number }>;

type AB = Readonly<{ a: number; b: string }>;

test('Exact keeps the keys and the properties of its type', () => {
  expectType<keyof Exact<A>, 'a'>('=');

  expectType<Exact<A>['a'], number>('=');

  expectType<Exact<A>, A>('<=');

  expectType<IsExact<Exact<A>>, true>('=');

  expectType<IsExact<Exact<A> | Exact<AB>>, true>('=');

  assert.isTrue(true);
});

test('Exact is not taken by width subtyping', () => {
  // A value with more keys is not exact for fewer.
  expectType<Exact<AB>, Exact<A>>('!<=');

  // Nor is a plain value exact.
  expectType<A, Exact<A>>('!<=');

  assert.isTrue(true);
});

test('what is derived from an exact type is not exact', () => {
  expectType<IsExact<A>, false>('=');

  // An intersection has more keys than the brand (`Object.assign`'s result).
  expectType<IsExact<Exact<A> & Readonly<{ c: 0 }>>, false>('=');

  // Mapped types and object spread drop the brand.
  expectType<IsExact<Readonly<Exact<A>>>, false>('=');

  expectType<IsExact<Partial<Exact<A>>>, false>('=');

  expectType<IsExact<Pick<Exact<AB>, 'a'>>, false>('=');

  expectType<IsExact<Omit<Exact<AB>, 'b'>>, false>('=');

  const exactA = pickExact({ a: 1 } as const, ['a']);

  // The value is a plain object; the brand is only in its type, which a class
  // instance's spread would lose.
  // eslint-disable-next-line @typescript-eslint/no-misused-spread
  const spread = { ...exactA, c: 0 } as const;

  expectType<IsExact<typeof spread>, false>('=');

  expectType<typeof spread, Readonly<{ a: 1; c: 0 }>>('~=');

  assert.deepStrictEqual(spread, { a: 1, c: 0 });

  // A union with a plain member is not exact.
  expectType<IsExact<Exact<A> | AB>, boolean>('=');
});
