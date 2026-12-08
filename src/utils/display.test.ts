import { describe, expect, it } from 'vitest'
import { DEFAULT_DISPLAY, displayAttributes, isDefault, parseDisplay } from './display'
import { readFileSync } from 'node:fs'

describe('display settings', () => {
  it('reads a saved value and ignores anything unexpected', () => {
    expect(parseDisplay(null)).toEqual(DEFAULT_DISPLAY)
    expect(parseDisplay('not json')).toEqual(DEFAULT_DISPLAY)
    expect(parseDisplay('{"text":"huge","contrast":"yes","underline":true}')).toEqual({ ...DEFAULT_DISPLAY, underline: true })
    expect(parseDisplay('{"text":"larger","contrast":true,"underline":false,"still":true}')).toEqual({ text: 'larger', contrast: true, underline: false, still: true })
  })

  it('sets an attribute only for settings that are on', () => {
    expect(displayAttributes(DEFAULT_DISPLAY)).toEqual({ 'data-text': null, 'data-contrast': null, 'data-links': null, 'data-motion': null })
    expect(displayAttributes({ text: 'large', contrast: true, underline: true, still: true })).toEqual({
      'data-text': 'large',
      'data-contrast': 'more',
      'data-links': 'underline',
      'data-motion': 'reduce',
    })
    expect(isDefault(DEFAULT_DISPLAY)).toBe(true)
    expect(isDefault({ ...DEFAULT_DISPLAY, still: true })).toBe(false)
  })

  it('uses the same key and attributes as the script that runs before the first paint', () => {
    const early = readFileSync('public/theme-init.js', 'utf8')
    expect(early).toContain("'retirement-display'")
    for (const [name, value] of Object.entries(displayAttributes({ text: 'larger', contrast: true, underline: true, still: true }))) {
      expect(early).toContain(name)
      expect(early).toContain(value!)
    }
  })

  it('styles every attribute value in index.css', () => {
    const css = readFileSync('src/index.css', 'utf8')
    for (const selector of ['[data-text="large"]', '[data-text="larger"]', '[data-contrast="more"]', '[data-links="underline"]', '[data-motion="reduce"]']) {
      expect(css).toContain(selector)
    }
  })
})
