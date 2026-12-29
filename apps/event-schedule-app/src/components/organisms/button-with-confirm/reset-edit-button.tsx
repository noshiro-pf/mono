import type { Bindable, JSX } from 'synstate-dom';
import { Result } from 'ts-data-forge';
import { dict } from '../../../constants/index.mjs';
import { showSuccessToast } from '../../../functions/index.mjs';
import { toaster } from '../../../store/index.mjs';
import { ButtonWithConfirm } from './button-with-confirm.js';

const dc = dict.eventSettingsPage.resetEditButton;

type Props = Readonly<{
  /** Resets the form, and says whether it did. */
  onConfirmClick: () => Result<unknown, unknown>;
  disabled?: Bindable<boolean>;
}>;

const buttonConfig = { name: dc.name } as const;

const dialogConfig = {
  intent: 'danger',
  icon: 'reset',
  message: dc.resetConfirmation,
  cancelButtonText: dict.common.buttonText.cancel,
  confirmButtonText: dc.name,
} as const;

export const ResetEditButton = ({
  onConfirmClick,
  disabled,
}: Props): JSX.Element => (
  <ButtonWithConfirm
    buttonConfig={buttonConfig}
    dialogConfig={dialogConfig}
    disabled={disabled}
    onConfirmClick={() => {
      const res = onConfirmClick();

      // No toast for an `Err`, which is a reset of a form drawn before its
      // event was read: one the page never draws, so there is nothing to say.
      if (Result.isOk(res)) {
        showSuccessToast({
          toast: toaster,
          message: dc.resetResultMessage,
          after: res,
        });
      }
    }}
  />
);
