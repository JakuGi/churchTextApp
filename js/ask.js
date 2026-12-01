/**
 * Vlastné okná s otázkou (od a0.1.32) namiesto confirm()/prompt().
 * Systémové okno vo WebView má v hlavičke adresu
 * „https://assets.androidplatform.net“ a nezapadá do vzhľadu appky.
 */

let box = null;

function ensureDialog() {
  if (box) return box;
  box = document.createElement('dialog');
  box.className = 'dialog ask';
  box.innerHTML = `
    <h3 class="ask__title"></h3>
    <p class="ask__text"></p>
    <input class="input ask__input" type="text" hidden>
    <div class="dialog__actions ask__actions">
      <button type="button" class="btn btn--big ask__cancel">Zrušiť</button>
      <button type="button" class="btn btn--big ask__ok"></button>
    </div>`;
  document.body.appendChild(box);
  return box;
}

/** Názov okna podľa otázky, keď ho volajúci nedá. */
function guessTitle(message) {
  const text = message.toLowerCase();
  if (/zmaza|odstráni/.test(text)) return 'Zmazanie';
  if (/prepísa/.test(text)) return 'Prepísanie';
  if (/vyprázdni/.test(text)) return 'Vyprázdnenie setu';
  if (/neuložené/.test(text)) return 'Neuložené zmeny';
  return 'Organista';
}

function open(message, { title, ok = 'OK', danger = false, input = null } = {}) {
  const dialog = ensureDialog();
  const field = dialog.querySelector('.ask__input');
  const okButton = dialog.querySelector('.ask__ok');
  dialog.querySelector('.ask__title').textContent = title || guessTitle(message);
  dialog.querySelector('.ask__text').textContent = message;
  okButton.textContent = ok;
  okButton.className = `btn btn--big ask__ok ${danger ? 'btn--danger-fill' : 'btn--primary'}`;
  field.hidden = input === null;
  field.value = input ?? '';

  return new Promise((resolve) => {
    const finish = (value) => {
      dialog.onclose = null;
      if (dialog.open) dialog.close();
      resolve(value);
    };
    okButton.onclick = () => finish(input === null ? true : field.value);
    dialog.querySelector('.ask__cancel').onclick = () => finish(input === null ? false : null);
    dialog.onclose = () => finish(input === null ? false : null);
    field.onkeydown = (event) => { if (event.key === 'Enter') okButton.click(); };
    dialog.showModal();
    if (input !== null) field.focus();
    else okButton.focus();
  });
}

/** Otázka áno/nie – vráti Promise<boolean>. */
export function askConfirm(message, options = {}) {
  return open(message, options);
}

/** Otázka s textovým poľom – vráti Promise<string|null> (null = zrušené). */
export function askText(message, defaultValue = '', options = {}) {
  return open(message, { ...options, input: String(defaultValue) });
}
