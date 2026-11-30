// Example: src/exact/pick-exact.mts (pickExact)
import { type Exact, hasKey, pickExact } from 'ts-std-forge';

if (import.meta.vitest !== undefined) {
  test('main', () => {
    // embed-sample-code-ignore-above
    type Circle = Readonly<{ kind?: 'circle'; radius: number }>;

    type Square = Readonly<{ side: number }>;

    // A value may have properties its type does not name.
    const wide = { radius: 1, side: 2 } as const;

    const circle: Circle = wide;

    const shapes: readonly (Exact<Circle> | Exact<Square>)[] = [
      pickExact(circle, ['kind', 'radius']),
      pickExact({ side: 3 } as const, ['side']),
    ] as const;

    const sides = shapes.map((shape) =>
      hasKey(shape, 'side') ? shape.side : undefined,
    );

    assert.deepStrictEqual(sides, [undefined, 3]);

    // embed-sample-code-ignore-below
  });
}
