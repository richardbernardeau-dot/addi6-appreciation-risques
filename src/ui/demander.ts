// Question oui / non : boîte de dialogue Windows dans l'appli, confirm() dans un navigateur.
export async function demander(message: string, titre = 'Confirmation'): Promise<boolean> {
  if ('__TAURI_INTERNALS__' in window) {
    const { ask } = await import('@tauri-apps/plugin-dialog');
    return ask(message, { title: titre, kind: 'warning', okLabel: 'Oui', cancelLabel: 'Non' });
  }
  return window.confirm(message);
}
