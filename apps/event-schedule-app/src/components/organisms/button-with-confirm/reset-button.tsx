import type { Bindable, JSX } from 'synstate-dom';
import type { Ok } from 'ts-data-forge';
import { dict } from '../../../constants/index.mjs';
import { showSuccessToast } from '../../../functions/index.mjs';
import { toaster } from '../../../store/index.mjs';
import { ButtonWithConfirm } from './button-with-confirm.js';

const dc = dict.eventSettingsPage.resetButton;

type Props = Readonly<{
  /** Resets the form, which cannot fail. */
  onConfirmClick: () => Ok<unknown>;
  disabled?: Bindable<boolean>;
}>;

const buttonConfig = { name: dc.name } as const;

const dialogConfig = {
  intent: 'danger',
  icon: 'reset',
  message: dc.resetConfirmation,
  cancelButtonText: dict.common.buttonText.cancel,
  confirmButtonText: dict.common.buttonText.reset,
} as const;

export const ResetButton = ({
  onConfirmClick,
  disabled,
}: Props): JSX.Element => (
  <ButtonWithConfirm
    buttonConfig={buttonConfig}
    dialogConfig={dialogConfig}
    disabled={disabled}
    onConfirmClick={() => {
      showSuccessToast({
        toast: toaster,
        message: dc.resetResultMessage,
        after: onConfirmClick(),
      });
    }}
  />
);
