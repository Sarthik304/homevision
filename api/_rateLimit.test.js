import { describe, expect, it } from 'vitest'
import { createRateLimiter } from './_rateLimit'

function limiter(limit = 3, windowMs = 60_000) {
  let time = 1_000_000
  const l = createRateLimiter({ limit, windowMs, now: () => time })
  return { ...l, advance: (ms) => (time += ms) }
}

describe('createRateLimiter', () => {
  it('lets calls through up to the limit, then refuses', () => {
    const l = limiter(3)
    expect([1, 2, 3].map(() => l.check('ann').allowed)).toEqual([true, true, true])
    expect(l.check('ann').allowed).toBe(false)
  })

  it('counts each person separately', () => {
    const l = limiter(1)
    expect(l.check('ann').allowed).toBe(true)
    expect(l.check('bob').allowed).toBe(true)
    expect(l.check('ann').allowed).toBe(false)
  })

  it('says how long until the oldest call falls out of the window', () => {
    const l = limiter(2, 60_000)
    l.check('ann')
    l.advance(20_000)
    l.check('ann')
    l.advance(10_000)
    expect(l.check('ann')).toEqual({ allowed: false, retryAfterSeconds: 30 }) // first call was 30 s ago; it expires in 30 s
  })

  it('lets someone back in once their old calls have expired', () => {
    const l = limiter(1, 60_000)
    l.check('ann')
    expect(l.check('ann').allowed).toBe(false)
    l.advance(60_001)
    expect(l.check('ann').allowed).toBe(true)
  })

  it('does not count a refused call against the person', () => {
    const l = limiter(1, 60_000)
    l.check('ann')
    l.advance(30_000)
    l.check('ann') // refused
    l.advance(30_001) // the first call has now expired; the refused one must not still be counted
    expect(l.check('ann').allowed).toBe(true)
  })
})
