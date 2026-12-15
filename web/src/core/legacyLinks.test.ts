import { describe, expect, it } from 'vitest'
import { withoutLegacyState } from './legacyLinks'

describe('withoutLegacyState', () => {
  it('drops state and keeps the rest verbatim', () => {
    expect(withoutLegacyState('?state=abcd1234&s=acebozem')).toBe('?s=acebozem')
    expect(withoutLegacyState('?s=acebozem&state=x&vars=air_temp,ppt&q=a+b')).toBe(
      '?s=acebozem&vars=air_temp,ppt&q=a+b',
    )
    expect(withoutLegacyState('?%73tate=x&s=a')).toBe('?s=a')
  })
  it('returns empty when nothing is left', () => {
    expect(withoutLegacyState('?state=abcd1234')).toBe('')
    expect(withoutLegacyState('')).toBe('')
    expect(withoutLegacyState('?')).toBe('')
  })
  it('keeps keys that only look like state, or do not decode', () => {
    expect(withoutLegacyState('?states=1&xstate=2')).toBe('?states=1&xstate=2')
    expect(withoutLegacyState('?%E0%A4%A=1')).toBe('?%E0%A4%A=1')
  })
})
