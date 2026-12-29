import { Button, type IconName, type IconName20 } from 'blueprint-synstate';
import { createState, onCleanup } from 'synstate';
import { constant, type Bindable, type JSX } from 'synstate-dom';
import { isPromiseLike } from '../../../functions/index.mjs';
import { nowrapClass } from '../../styled/index.mjs';
import { ConfirmDialog } from './confirm-dialog.js';

type Props = Readonly<{
  onConfirmClick: (() => Promise<void>) | (() => void);
  disabled?: Bindable<boolean>;
  loading?: Bindable<boolean>;
  buttonConfig: Readonly<{
    name: string | undefined;
    intent?: Intent;
    icon?: IconName;
    minimal?: boolean;
  }>;
  dialogConfig: Readonly<{
    icon?: IconName20;
    intent?: Intent;
    message: string;
    description?: string;
    cancelButtonText: string;
    confirmButtonText: string;
  }>;
}>;

/**
 * A button that asks in an alert before it does what it says. It says nothing
 * of the outcome, which it cannot see: a promise that settles is no write that
 * went through (#4402). `onConfirmClick` shows its own toast.
 */
export const ButtonWithConfirm = ({
  onConfirmClick,
  disabled,
  loading,
  buttonConfig,
  dialogConfig,
}: Props): JSX.Element => {
  const [isOpen$, setIsOpen] = createState(false);

  const [loadingLocal$, setLoadingLocal] = createState(false);

  const loading$ = loading ?? loadingLocal$;

  let mut_alive = true;

  onCleanup(() => {
    mut_alive = false;
  });

  const onConfirm = (): void => {
    // `unknown`, not the declared `Promise<void> | void`: a `() => void` may
    // return anything at runtime — TypeScript's `void` accepts any value — so
    // `p !== undefined` would send a non-thenable down the `.then` branch.
    const p: unknown = onConfirmClick();

    if (isPromiseLike(p)) {
      setLoadingLocal(true);

      // A rejection leaves the dialog open, no longer loading, so that it can
      // be confirmed again or cancelled.
      Promise.resolve(p)
        .then(() => {
          if (mut_alive) {
            setIsOpen(false);
          }
        })
        .catch(console.error)
        .finally(() => {
          if (mut_alive) {
            setLoadingLocal(false);
          }
        });
    } else {
      setIsOpen(false);
    }
  };

  return (
    <>
      <Button
        class={nowrapClass}
        data-e2e={constant('button-with-confirmation')}
        disabled={disabled}
        icon={buttonConfig.icon}
        intent={buttonConfig.intent ?? 'none'}
        loading={loading$}
        {...(buttonConfig.name === undefined
          ? {}
          : { text: constant(buttonConfig.name) })}
        variant={constant(buttonConfig.minimal === true ? 'minimal' : 'solid')}
        onClick={() => {
          setIsOpen(true);
        }}
      />
      <ConfirmDialog
        cancelButtonText={dialogConfig.cancelButtonText}
        confirmButtonText={dialogConfig.confirmButtonText}
        description={dialogConfig.description}
        icon={dialogConfig.icon}
        intent={dialogConfig.intent ?? 'none'}
        isOpen={isOpen$}
        loading={loading$}
        message={dialogConfig.message}
        onCancel={() => {
          setIsOpen(false);
        }}
        onConfirm={onConfirm}
      />
    </>
  );
};
