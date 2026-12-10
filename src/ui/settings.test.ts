import { describe, expect, it } from 'vitest'
import { effectiveReduced } from './settings'

describe('réglages', () => {
  it('animations réduites : réglage du jeu, ou préférence du système qui l’emporte', () => {
    expect(effectiveReduced({ animations: 'full' }, false)).toBe(false)
    expect(effectiveReduced({ animations: 'reduced' }, false)).toBe(true)
    expect(effectiveReduced({ animations: 'full' }, true)).toBe(true)
  })
})
