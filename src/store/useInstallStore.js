import { create } from 'zustand'
import useToastStore from './useToastStore'

// Whether the browser is ready to install HomeVision as an app. Chrome, Edge and Android browsers announce it with a
// "beforeinstallprompt" event, which has to be kept until the person chooses to install (the browser's own banner is
// held back, so the choice is made from our button). Other browsers never send it, and then nothing is offered here.
const useInstallStore = create((set, get) => ({
  event: null, // the browser's install offer, once it has made one
  installed: false, // installed during this visit

  // asks the browser to show its install question -> 'accepted' | 'dismissed' | 'unavailable'
  install: async () => {
    const offer = get().event
    if (!offer) return 'unavailable'
    set({ event: null }) // an offer can be used once
    try {
      await offer.prompt()
      const { outcome } = await offer.userChoice
      if (outcome === 'dismissed') useToastStore.getState().show("Not installed. You can add it later from your browser's menu.")
      return outcome
    } catch {
      return 'unavailable'
    }
  },
}))

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    useInstallStore.setState({ event })
  })
  window.addEventListener('appinstalled', () => {
    useInstallStore.setState({ event: null, installed: true })
    useToastStore.getState().show('HomeVision is installed. Open it from your home screen or apps.')
  })
}

export default useInstallStore
