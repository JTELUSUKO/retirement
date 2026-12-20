import { useEffect, useState, type ReactNode } from 'react'
import { applyDisplay, DEFAULT_DISPLAY, isDefault, KEY, savedDisplay, saveDisplay, type Display, type TextSize } from '../utils/display'
import { Icon } from './Icons'
import { tabClass } from './styles'
import { usePopover } from './usePopover'

const SIZES: { value: TextSize; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'larger', label: 'Larger' },
]

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (on: boolean) => void; label: string; hint: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-teal-700 dark:accent-teal-400" />
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  )
}

/**
 * Display settings beside the theme switch: text size, more contrast, underlined links and no animation. Applied to
 * the whole page at once and saved in this browser (src/utils/display.ts). 32×32px button: the calculator pages'
 * placeholder (#theme-switch) reserves room for it and the theme switch.
 */
export function DisplayMenu() {
  const [display, setDisplay] = useState<Display>(savedDisplay)
  const { open, setOpen, position, ref, button, onBlur } = usePopover(288)

  const change = (next: Partial<Display>) => {
    const value = { ...display, ...next }
    setDisplay(value)
    applyDisplay(value)
    saveDisplay(value)
  }

  // Changed in another tab, or back on a page restored as it was left before the choice changed
  useEffect(() => {
    const sync = () => {
      const saved = savedDisplay()
      // Same choice as shown: keep the current state (no re-render)
      setDisplay((current) => (JSON.stringify(current) === JSON.stringify(saved) ? current : saved))
      applyDisplay(saved)
    }
    // Other keys (the plan itself is saved here too) don't matter; a null key means storage was cleared
    const onStorage = (e: StorageEvent) => (e.key === KEY || e.key === null) && sync()
    const onShow = (e: PageTransitionEvent) => e.persisted && sync()
    // The page should match the menu even where public/theme-init.js didn't run (blocked or missing)
    applyDisplay(savedDisplay())
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onShow)
    }
  }, [])

  return (
    <div ref={ref} className="relative print:hidden" onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? 'display-menu' : undefined}
        aria-label="Display settings"
        title="Display settings: text size, contrast, links, animation"
        onClick={() => setOpen(!open)}
        className={`inline-flex h-8 w-8 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${tabClass(!isDefault(display))}`}
      >
        <Icon name="text" size={17} />
      </button>
      {open && position && (
        <div
          id="display-menu"
          role="group"
          aria-label="Display settings"
          style={position}
          className="fixed z-30 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 text-left text-sm font-normal text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <fieldset>
            <legend className="px-1.5 font-semibold">Text size</legend>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {SIZES.map(({ value, label }) => (
                <label key={value} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name="text-size"
                    value={value}
                    checked={display.text === value}
                    onChange={() => change({ text: value })}
                    className="peer sr-only"
                  />
                  <span
                    className={`flex h-9 items-center justify-center peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-600 ${tabClass(display.text === value)}`}
                  >
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="border-t border-slate-200 pt-1 dark:border-slate-700">
            <Toggle checked={display.contrast} onChange={(contrast) => change({ contrast })} label="More contrast" hint="Darker grey text and borders (lighter in dark mode)" />
            <Toggle checked={display.underline} onChange={(underline) => change({ underline })} label="Underline links" hint="So links don't rely on colour" />
            <Toggle checked={display.still} onChange={(still) => change({ still })} label="Stop animations" hint="No moving or glowing parts" />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-1.5 pt-2 dark:border-slate-700">
            <p className="text-xs text-muted">Saved in this browser only.</p>
            {!isDefault(display) && (
              <button
                type="button"
                // The button goes away once everything is back to normal: focus moves to the menu button, not the page
                onClick={() => {
                  change(DEFAULT_DISPLAY)
                  button.current?.focus()
                }}
                className="rounded-md px-2 py-1 text-xs font-medium text-teal-800 underline underline-offset-2 hover:bg-slate-100 dark:text-teal-300 dark:hover:bg-slate-800">
                Reset
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
