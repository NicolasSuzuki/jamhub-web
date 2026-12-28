type PedalKey = Pick<KeyboardEvent, 'key' | 'repeat' | 'defaultPrevented' | 'isComposing' |
  'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

export function acceptsPedal(event: PedalKey, panel: HTMLElement | null, doc: Document) {
  if (event.key !== 'PageDown' || event.repeat || event.defaultPrevented || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  if (!panel || doc.hidden || panel.closest('[inert], [hidden], [aria-hidden="true"]') ||
      !panel.getClientRects().length || panel.checkVisibility?.({visibilityProperty: true}) === false) return false;
  if (doc.activeElement?.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"]')) return false;
  return Array.from(doc.querySelectorAll('dialog[open], [role="dialog"], [role="alertdialog"]'))
    .every(dialog => dialog.contains(panel) || !dialog.getClientRects().length);
}
