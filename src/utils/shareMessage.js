import { DISCLAIMER_SHORT } from '../constants/disclaimer'

// The words that travel with a share link, and the addresses that hand them to WhatsApp and to the mail app.
// (The design's name is the only thing someone typed: it is encoded into the address, never put in as markup.)

// one short line, then the link follows it
export function shareMessage(name) {
  return `Have a look at my home plan "${name}" on HomeVision:`
}

export function whatsappUrl(link, name) {
  return `https://wa.me/?text=${encodeURIComponent(`${shareMessage(name)} ${link}`)}`
}

export function mailtoUrl(link, name) {
  const body = `${shareMessage(name)}\n\n${link}\n\nYou can look around it in 2D and walk through it in 3D. No sign-up needed to view it.\n\n${DISCLAIMER_SHORT}`
  return `mailto:?subject=${encodeURIComponent(`${name} — my home plan`)}&body=${encodeURIComponent(body)}`
}
