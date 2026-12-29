import { Result } from 'ts-data-forge';
import { showSuccessToast, showToast } from './toaster.mjs';

describe(showSuccessToast, () => {
  test('shows a success toast, which closes by itself', async () => {
    const { toast, shown } = setup();

    showSuccessToast({ toast, after: Result.ok(1), message: 'Added.' });

    await toast;

    assert.deepStrictEqual(shown, [{ intent: 'success', timeout: 2000 }]);
  });

  test('takes no Result that is not known to be Ok', () => {
    const { toast } = setup();

    // A function's answer, which an initializer cannot narrow.
    const res = write();

    // A write's Result is no witness until narrowed to Ok: what said "added"
    // after the database refused the write (#4402).
    // @ts-expect-error The Result may be an Err.
    showSuccessToast({ toast, after: res, message: 'Added.' });

    // @ts-expect-error An Err is no witness.
    showSuccessToast({ toast, after: Result.err('x'), message: 'Added.' });

    // @ts-expect-error A success toast says what it follows.
    showSuccessToast({ toast, message: 'Added.' });

    expect(res).toBeDefined();
  });
});

describe(showToast, () => {
  test('shows a danger toast, which stays until closed', async () => {
    const { toast, shown } = setup();

    showToast({ toast, intent: 'danger', message: 'Failed.' });

    await toast;

    assert.deepStrictEqual(shown, [{ intent: 'danger', timeout: 0 }]);
  });

  test('takes no success intent', () => {
    const { toast } = setup();

    // Success goes through `showSuccessToast`, which asks for what it follows.
    // @ts-expect-error `success` is not an intent of `showToast`.
    showToast({ toast, intent: 'success', message: 'Added.' });

    expect(toast).toBeDefined();
  });
});

const write = (): Result<number, string> => Result.err('refused');

const setup = (): Readonly<{
  toast: Promise<Toaster>;
  shown: readonly Readonly<{
    intent: Intent | undefined;
    timeout: number | undefined;
  }>[];
}> => {
  const mut_shown: Readonly<{
    intent: Intent | undefined;
    timeout: number | undefined;
  }>[] = [];

  const toaster: Toaster = {
    show: (props) => {
      mut_shown.push({ intent: props.intent, timeout: props.timeout });

      return `toast-${mut_shown.length}`;
    },
    dismiss: () => undefined,
    clear: () => undefined,
    getToasts: () => [],
    remove: () => undefined,
  } as const;

  return { toast: Promise.resolve(toaster), shown: mut_shown } as const;
};
