import { describe, expect, it } from 'vitest'
import { mailtoUrl, shareMessage, whatsappUrl } from './shareMessage'

const LINK = 'https://homevision-beta.vercel.app/?design=abc-123'

describe('shareMessage', () => {
  it('names the design', () => {
    expect(shareMessage('My flat')).toBe('Have a look at my home plan "My flat" on HomeVision:')
  })
})

describe('whatsappUrl', () => {
  it('hands WhatsApp the message with the link after it', () => {
    const url = new URL(whatsappUrl(LINK, 'My flat'))
    expect(url.origin + url.pathname).toBe('https://wa.me/')
    expect(url.searchParams.get('text')).toBe(`Have a look at my home plan "My flat" on HomeVision: ${LINK}`)
  })

  it('keeps characters that mean something in an address from breaking it', () => {
    const url = new URL(whatsappUrl(LINK, 'Tom & Jerry\'s #1 house?'))
    expect(url.searchParams.get('text')).toContain("Tom & Jerry's #1 house?")
    expect([...url.searchParams.keys()]).toEqual(['text'])
  })
})

describe('mailtoUrl', () => {
  it('fills in the subject and the body, link included', () => {
    const url = mailtoUrl(LINK, 'My flat')
    expect(url.startsWith('mailto:?')).toBe(true)
    const query = new URLSearchParams(url.slice('mailto:?'.length))
    expect(query.get('subject')).toBe('My flat — my home plan')
    expect(query.get('body')).toContain(LINK)
    expect(query.get('body')).toContain('"My flat"')
  })

  it('stays one address however the name is written', () => {
    const query = new URLSearchParams(mailtoUrl(LINK, 'a&body=x\nb').slice('mailto:?'.length))
    expect([...query.keys()].sort()).toEqual(['body', 'subject'])
    expect(query.get('subject')).toBe('a&body=x\nb — my home plan')
  })
})
