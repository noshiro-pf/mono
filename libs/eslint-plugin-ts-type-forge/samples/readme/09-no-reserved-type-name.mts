/* eslint-disable @stylistic/padding-line-between-statements */
import { expectType } from 'ts-data-forge';

{
  // embed-sample-code-ignore-above
  // ❌ the fixes would write `MutableRecord` and `StrictPick` here
  type MutableRecord<K extends PropertyKey, V> = Record<K, V>;
  type Wrap<StrictPick> = readonly [StrictPick];
  // embed-sample-code-ignore-below

  expectType<MutableRecord<'a', 1>, Record<'a', 1>>('=');
  expectType<Wrap<1>, readonly [1]>('=');
}

{
  // embed-sample-code-ignore-above
  // ✅
  type Wrap<T> = readonly [T];
  // embed-sample-code-ignore-below

  expectType<Wrap<1>, readonly [1]>('=');
}
