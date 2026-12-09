export type AdminDialogOptions = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
};

let resolveCurrent: ((confirmed: boolean) => void) | undefined;
let currentIsConfirmation = false;

function openDialog(options: AdminDialogOptions, confirmation: boolean): Promise<boolean> {
  const dialog = document.querySelector<HTMLDialogElement>('#admin-dialog');
  const title = document.querySelector<HTMLElement>('#admin-dialog-title');
  const message = document.querySelector<HTMLElement>('#admin-dialog-message');
  const icon = document.querySelector<HTMLElement>('#admin-dialog-icon');
  const confirmButton = document.querySelector<HTMLButtonElement>('#admin-dialog-confirm');
  const cancelButton = document.querySelector<HTMLButtonElement>('#admin-dialog-cancel');

  if (!dialog || !title || !message || !icon || !confirmButton || !cancelButton) {
    console.error('[AdminDialog] Dialog admin tidak tersedia.');
    return Promise.resolve(false);
  }

  if (dialog.open) finishDialog(false);

  title.textContent = options.title;
  message.textContent = options.message;
  confirmButton.textContent = options.confirmText || (confirmation ? 'Lanjutkan' : 'Mengerti');
  confirmButton.className = `min-h-10 rounded-lg px-4 text-sm font-bold text-white ${options.danger ? 'bg-red-700 hover:bg-red-800' : 'bg-village-800 hover:bg-village-900'}`;
  cancelButton.textContent = options.cancelText || 'Batal';
  cancelButton.hidden = !confirmation;
  icon.className = `inline-flex h-10 w-10 items-center justify-center rounded-full ${options.danger ? 'bg-red-50 text-red-700' : 'bg-village-50 text-village-800'}`;
  currentIsConfirmation = confirmation;

  return new Promise((resolve) => {
    resolveCurrent = resolve;
    dialog.showModal();
  });
}

function finishDialog(confirmed: boolean) {
  const dialog = document.querySelector<HTMLDialogElement>('#admin-dialog');
  const resolve = resolveCurrent;
  resolveCurrent = undefined;
  if (dialog?.open) dialog.close();
  resolve?.(confirmed);
}

const confirmButton = document.querySelector<HTMLButtonElement>('#admin-dialog-confirm');
const cancelButton = document.querySelector<HTMLButtonElement>('#admin-dialog-cancel');
const dialogElement = document.querySelector<HTMLDialogElement>('#admin-dialog');

confirmButton?.addEventListener('click', () => finishDialog(currentIsConfirmation));
cancelButton?.addEventListener('click', () => finishDialog(false));
dialogElement?.addEventListener('cancel', (event) => {
  event.preventDefault();
  finishDialog(false);
});

export function adminConfirm(options: AdminDialogOptions): Promise<boolean> {
  return openDialog(options, true);
}

export async function adminNotice(options: Pick<AdminDialogOptions, 'title' | 'message' | 'danger'>): Promise<void> {
  await openDialog(options, false);
}
