// Example: src/guard/has-key.mts (hasKey on an exact value)
import { type Exact, hasKey, pickExact } from 'ts-std-forge';

if (import.meta.vitest !== undefined) {
  test('main', () => {
    // embed-sample-code-ignore-above
    type Circle = Readonly<{ radius: number }>;

    type Square = Readonly<{ side: number }>;

    const shapes: readonly (Exact<Circle> | Exact<Square>)[] = [
      pickExact({ radius: 1 } as const, ['radius']),
      pickExact({ side: 2 } as const, ['side']),
    ] as const;

    const areas = shapes.map((shape) =>
      hasKey(shape, 'radius')
        ? // `shape` is `Exact<Circle>` here,
          Math.PI * shape.radius ** 2
        : // and `Exact<Square>` here.
          shape.side ** 2,
    );

    assert.deepStrictEqual(areas, [Math.PI, 4]);

    // embed-sample-code-ignore-below
  });
}
