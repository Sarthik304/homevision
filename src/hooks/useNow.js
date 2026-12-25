import { useEffect, useState } from 'react'

// The time now (milliseconds), looked at again every `everyMs` (a minute) so "Edited 5 min ago" and a link's end date stay right
// while a dialog stays open. Reading the clock is kept out of the render itself, so a render always gives the same answer.
export default function useNow(everyMs = 60000) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(timer)
  }, [everyMs])
  return now
}
