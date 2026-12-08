import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { DisplayMenu } from '../components/DisplayMenu'
import { ThemeSwitch } from '../components/ThemeSwitch'

/** Calculator pages' headers are plain HTML: fills their #theme-switch placeholder with the theme switch and Display menu. */
export function mountThemeSwitch() {
  createRoot(document.getElementById('theme-switch')!).render(
    <StrictMode>
      <div className="flex items-center gap-1">
        <ThemeSwitch />
        <DisplayMenu />
      </div>
    </StrictMode>,
  )
}
