import { useEffect, useRef } from 'react'

// Calls `onSeen()` once, the first time the element behind the returned ref is on screen (or inside a scrolled box, once it
// scrolls into view). Where the browser cannot tell, it is called straight away. Used so the cards of "My designs" read a
// design's rooms only when their picture is wanted.
export default function useWhenSeen(onSeen) {
  const ref = useRef(null)
  const done = useRef(false)
  useEffect(() => {
    const element = ref.current
    if (!element || done.current) return undefined
    if (typeof IntersectionObserver === 'undefined') {
      done.current = true
      onSeen()
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          done.current = true
          onSeen()
          observer.disconnect()
        }
      },
      { rootMargin: '200px' }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [onSeen])
  return ref
}
