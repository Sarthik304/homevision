import { useSyncExternalStore } from 'react'

const subscribe = (callback) => {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

// false while the browser says there is no connection; live. (A browser that cannot tell is treated as online.)
export default function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine !== false, () => true)
}
