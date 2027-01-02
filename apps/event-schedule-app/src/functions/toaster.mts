import { constant, type Child } from 'synstate-dom';
import { match, type Ok } from 'ts-data-forge';
import type { StrictExclude } from 'ts-type-forge';

/**
 * Shows any toast but a success: an error, a warning, or a note. A success goes
 * through {@link showSuccessToast}, which asks for what it follows.
 */
export const showToast = ({
  isCloseButtonShown = true,
  toast,
  message,
  intent,
  icon,
}: Readonly<{
  isCloseButtonShown?: boolean;
  toast: Promise<Toaster>;
  /** Text, or an element. */
  message: Child | string;
  // Only the success intent asks for an `Ok`: the type stops a success toast
  // shown with no outcome in hand, not a note dressed as one (`icon: 'tick'`).
  intent: StrictExclude<Intent, 'success'>;
  icon?: IconName;
}>): void => {
  show({ isCloseButtonShown, toast, message, intent, icon });
};

/**
 * Says that something went through. `after` is what says so: the `Ok` of what
 * did it, which a `Result` is only once narrowed (by `Result.isOk`, or past a
 * `Result.isErr` that returned). A change made in memory, which cannot fail, is
 * vouched for by the function that makes it returning an `Ok`.
 *
 * Shown on less, a success toast said "added" after the database refused the
 * write (#4402). Code that holds no `Ok` has not seen the outcome, and leaves
 * the toast to the code that has.
 */
export const showSuccessToast = ({
  isCloseButtonShown = true,
  toast,
  message,
  icon,
}: Readonly<{
  isCloseButtonShown?: boolean;
  toast: Promise<Toaster>;
  /** Text, or an element. */
  message: Child | string;
  /** Read by its type alone: the caller's proof, not an input. */
  // Any `Ok` passes, one written on the spot too: the type stops a toast shown
  // with no outcome in hand, and a `Result.ok` beside the toast reads as the
  // claim it is.
  // `Ok<unknown>`, not the `Ok` of a verdict: it proves that the call went
  // through, which is what the toast is about; what a verdict inside the `Ok`
  // says (a check that answered no) is the caller's to read before this.
  after: Ok<unknown>;
  icon?: IconName;
}>): void => {
  show({ isCloseButtonShown, toast, message, intent: 'success', icon });
};

const show = ({
  isCloseButtonShown,
  toast,
  message,
  intent,
  icon,
}: Readonly<{
  isCloseButtonShown: boolean;
  toast: Promise<Toaster>;
  message: Child | string;
  intent: Intent;
  icon: IconName | undefined;
}>): void => {
  toast
    .then((t) =>
      t.show({
        isCloseButtonShown,
        timeout: intent === 'danger' || intent === 'warning' ? 0 : 2000,
        intent,
        message: typeof message === 'string' ? constant(message) : message,
        icon:
          icon ??
          match(intent, {
            danger: 'error',
            success: 'tick',
            warning: 'warning-sign',
            primary: undefined,
            none: undefined,
          }),
      }),
    )
    .catch(console.error);
};
