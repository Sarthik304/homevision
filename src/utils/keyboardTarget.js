// typing in a field is never a shortcut — keys there edit the text (and the browser's own undo applies)
export function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false
  return /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable
}

// a dialog (sign-in, my designs…) is open: the plan behind it isn't what's being edited
export function isDialogOpen() {
  return document.querySelector('[data-modal]') !== null
}

// the right-click menu on the plan is open: the arrow keys move around it, not the plan
export function isMenuOpen() {
  return document.querySelector('[data-context-menu]') !== null
}

// a control that has its own use for the arrow keys (a slider, a set of radio buttons, a menu…): they are not for the plan there
const ARROW_WIDGETS = '[role="slider"],[role="radio"],[role="tab"],[role="menu"],[role="menuitem"],[role="listbox"],[role="option"],[role="combobox"],[role="spinbutton"],[role="tree"],[role="treeitem"],[role="grid"]'
export function usesArrowKeys(target) {
  return target instanceof Element && target.closest(ARROW_WIDGETS) !== null
}
