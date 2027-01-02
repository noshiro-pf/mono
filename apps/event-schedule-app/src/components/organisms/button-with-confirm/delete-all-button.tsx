import type { JSX } from 'synstate-dom';
import { dict } from '../../../constants/index.mjs';
import { showToast } from '../../../functions/index.mjs';
import { toaster } from '../../../store/index.mjs';
import { ButtonWithConfirm } from './button-with-confirm.js';

const dc = dict.eventSettingsPage.section2;

type Props = Readonly<{ onConfirmDeleteAll: () => void }>;

const buttonConfig = {
  name: dc.removeAllDates,
  icon: 'trash',
  intent: 'danger',
} as const;

const dialogConfig = {
  icon: 'trash',
  intent: 'danger',
  message: dc.removeAllConfirmation,
  cancelButtonText: dict.common.buttonText.cancel,
  confirmButtonText: dict.common.buttonText.delete,
} as const;

export const DeleteAllButton = ({ onConfirmDeleteAll }: Props): JSX.Element => (
  <ButtonWithConfirm
    buttonConfig={buttonConfig}
    dialogConfig={dialogConfig}
    onConfirmClick={() => {
      onConfirmDeleteAll();

      // A note, not a success: `'none'` asks for no `Ok`.
      showToast({
        toast: toaster,
        message: dc.removeAllResultMessage,
        intent: 'none',
      });
    }}
  />
);
