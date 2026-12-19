// A tiny "no more than N per window" counter, kept in memory. Each call to the photo-import endpoint
// spends the Gemini quota, so a signed-in user can only make a handful an hour. (Serverless
// instances come and go, so this is a best-effort brake, not a hard guarantee — it stops a stuck
// loop or a careless script, which is what it is for.) The underscore keeps Vercel from treating
// this file as an endpoint of its own.
export function createRateLimiter({ limit, windowMs, now = Date.now }) {
  const hits = new Map() // who -> the times of their calls still inside the window

  return {
    // -> { allowed: true } and counts the call, or { allowed: false, retryAfterSeconds }
    check(who) {
      const time = now()
      const recent = (hits.get(who) ?? []).filter((t) => time - t < windowMs)
      if (recent.length >= limit) {
        hits.set(who, recent)
        return { allowed: false, retryAfterSeconds: Math.ceil((windowMs - (time - recent[0])) / 1000) }
      }
      recent.push(time)
      hits.set(who, recent)
      // forget people who have gone quiet, so the map can't grow forever
      if (hits.size > 1000) hits.forEach((times, key) => times.every((t) => time - t >= windowMs) && hits.delete(key))
      return { allowed: true }
    },
  }
}
