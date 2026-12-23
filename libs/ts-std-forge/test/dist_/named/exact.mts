// Verifies that `Exact` narrows through the built `dist/` output. Declaration
// emit drops the type of a `private` member, which would leave the brand
// without its keys: `hasKey` would then narrow nothing on an exact value, and
// only a check of what was emitted would see it. This file is self-contained
// (no test-library imports) so any TypeScript version in the compatibility
// matrix can type-check it.

import { type Exact, hasKey, type IsExact, pickExact } from 'ts-std-forge';

type TypeEq<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

type ExpectTrue<B extends true> = B;

type Circle = Readonly<{ radius: number }>;

type Square = Readonly<{ side: number }>;

const circle = pickExact({ radius: 1, side: 2 } as Circle, ['radius']);

const square: Exact<Square> = pickExact({ side: 2 } as const, ['side']);

const shapes: readonly (Exact<Circle> | Exact<Square>)[] = [
  circle,
  square,
] as const;

// Each branch reads what only its member declares: both fail to compile where
// `hasKey` narrows nothing.
const radii = shapes.map((shape) =>
  hasKey(shape, 'radius') ? shape.radius : undefined,
);

const sides = shapes.map((shape) =>
  hasKey(shape, 'radius') ? undefined : shape.side,
);

const circleOf = (shape: Exact<Circle> | Exact<Square>) =>
  hasKey(shape, 'radius') ? shape : undefined;

const squareOf = (shape: Exact<Circle> | Exact<Square>) =>
  hasKey(shape, 'radius') ? undefined : shape;

type _Cases = readonly [
  ExpectTrue<TypeEq<typeof circle, Exact<Pick<Circle, 'radius'>>>>,
  ExpectTrue<IsExact<typeof circle>>,
  ExpectTrue<TypeEq<IsExact<Readonly<typeof circle>>, false>>,
  // Both ways: a width subtype is not exact for fewer keys.
  ExpectTrue<
    TypeEq<
      Exact<Readonly<{ radius: number; side: number }>> extends Exact<Circle>
        ? true
        : false,
      false
    >
  >,
  ExpectTrue<TypeEq<(typeof radii)[number], number | undefined>>,
  ExpectTrue<TypeEq<(typeof sides)[number], number | undefined>>,
  ExpectTrue<TypeEq<ReturnType<typeof circleOf>, Exact<Circle> | undefined>>,
  ExpectTrue<TypeEq<ReturnType<typeof squareOf>, Exact<Square> | undefined>>,
];

export type { _Cases };
