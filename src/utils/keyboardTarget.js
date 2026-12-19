// typing in a field is never a shortcut — keys there edit the text (and the browser's own undo applies)
export function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false
  return /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable
}

// a dialog (sign-in, my designs…) is open: the plan behind it isn't what's being edited
export function isDialogOpen() {
  return document.querySelector('[data-modal]') !== null
}
