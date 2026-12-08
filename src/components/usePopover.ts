import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent } from 'react'

const MARGIN = 8

/**
 * A button that opens a panel under it (the Free calculators and Display menus). The panel is fixed-positioned under
 * the button, right-aligned with it where there's room and always inside the screen. It closes on a tap outside, on
 * Esc (focus goes back to the button), when focus leaves it, and when Back restores the page as it was left.
 */
export function usePopover(maxWidth: number) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ left: number; top: number; width: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const r = button.current!.getBoundingClientRect()
      const width = Math.min(maxWidth, window.innerWidth - 2 * MARGIN)
      const left = Math.min(Math.max(r.right - width, MARGIN), window.innerWidth - width - MARGIN)
      setPosition({ left, top: r.bottom + 8, width })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, { passive: true })
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
    }
  }, [open, maxWidth])

  useEffect(() => {
    if (!open) return
    // pointerdown: iPhones don't send mousedown for taps on plain text
    const onPointer = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    // Page-wide (Safari doesn't focus a clicked button), skipping an Esc another field already used (e.g. a list)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const inside = ref.current?.contains(document.activeElement)
      setOpen(false)
      if (inside) button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Coming back with Back can restore the page as it was left (menu open): start closed
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setOpen(false)
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  // Tabbing out of the button and the panel closes it (for the wrapper's onBlur)
  const onBlur = (e: FocusEvent) => open && !ref.current?.contains(e.relatedTarget as Node | null) && e.relatedTarget && setOpen(false)

  return { open, setOpen, position, ref, button, onBlur }
}
