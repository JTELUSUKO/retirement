import { useSyncExternalStore } from 'react'

// Display settings: text size, more contrast, underlined links and no animation. Each is an attribute on <html> that
// src/index.css styles; public/theme-init.js reads the same key and sets them before the first paint. Saved in this
// browser only, like the theme (src/utils/theme.ts).

export type TextSize = 'normal' | 'large' | 'larger'

export interface Display {
  text: TextSize
  contrast: boolean
  underline: boolean
  still: boolean
}

export const DEFAULT_DISPLAY: Display = { text: 'normal', contrast: false, underline: false, still: false }

export const KEY = 'retirement-display'
const DISPLAY_EVENT = 'retirement-display-change'

/** Attribute and value for each setting that's on; public/theme-init.js uses the same names. */
export function displayAttributes(d: Display): Record<string, string | null> {
  return {
    'data-text': d.text === 'normal' ? null : d.text,
    'data-contrast': d.contrast ? 'more' : null,
    'data-links': d.underline ? 'underline' : null,
    'data-motion': d.still ? 'reduce' : null,
  }
}

/** Reads a saved value, ignoring anything unexpected (an older or hand-edited value). */
export function parseDisplay(raw: string | null): Display {
  if (!raw) return DEFAULT_DISPLAY
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof Display, unknown>>
    return {
      text: v.text === 'large' || v.text === 'larger' ? v.text : 'normal',
      contrast: v.contrast === true,
      underline: v.underline === true,
      still: v.still === true,
    }
  } catch {
    return DEFAULT_DISPLAY
  }
}

export function savedDisplay(): Display {
  try {
    return parseDisplay(localStorage.getItem(KEY))
  } catch {
    return DEFAULT_DISPLAY
  }
}

export function applyDisplay(d: Display) {
  for (const [name, value] of Object.entries(displayAttributes(d))) {
    if (value === null) document.documentElement.removeAttribute(name)
    else document.documentElement.setAttribute(name, value)
  }
  // Lets parts of the page that read a setting in code (useReducedMotion) notice the change
  window.dispatchEvent(new Event(DISPLAY_EVENT))
}

export function saveDisplay(d: Display) {
  try {
    if (isDefault(d)) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    // Storage blocked: the choice lasts until the page is left
  }
}

export const isDefault = (d: Display) =>
  d.text === DEFAULT_DISPLAY.text && d.contrast === DEFAULT_DISPLAY.contrast && d.underline === DEFAULT_DISPLAY.underline && d.still === DEFAULT_DISPLAY.still

/** Whether to skip animation: the device asks for less motion, or the visitor chose Stop animations. */
export function reducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-motion') === 'reduce') return true
  return (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ?? false
}

const MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** reducedMotion() that re-renders the component when Stop animations or the device setting changes. */
export function useReducedMotion() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia?.(MOTION_QUERY)
      window.addEventListener(DISPLAY_EVENT, notify)
      query?.addEventListener?.('change', notify)
      return () => {
        window.removeEventListener(DISPLAY_EVENT, notify)
        query?.removeEventListener?.('change', notify)
      }
    },
    reducedMotion,
    () => false,
  )
}
