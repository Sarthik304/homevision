// Putting HomeVision on a home screen or desktop so it opens like an app. Which way to offer that depends on the browser:
//   'prompt'  the browser has said the app can be installed, and one button asks it to (Chrome, Edge, Android)
//   'iphone'  an iPhone or iPad has no such button: the person does it from the Share button, so it is explained in words
//   null      nothing to offer: it is installed already (open as an app), or this browser has no way to install
// Framework-free, for testing.

// an iPhone or iPad (a newer iPad says it is a Mac, but a Mac has no touch screen)
export function isIphoneOrIpad({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) {
  return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)
}

// open as an installed app (and not as a page in the browser)
export function isInstalledApp(nav = {}, matchMedia = null) {
  return nav.standalone === true || Boolean(matchMedia?.('(display-mode: standalone)').matches)
}

export function installChoice({ canPrompt, installed, iphone }) {
  if (installed) return null
  if (canPrompt) return 'prompt'
  return iphone ? 'iphone' : null
}

export const IPHONE_STEPS = 'Tap the Share button in Safari (the square with an arrow, at the bottom or top of the screen), then choose Add to Home Screen.'
