// Applies a saved Light or Dark choice and the display settings before the page first paints, so it never flashes the
// other theme or a different text size. A plain file because the site's CSP blocks inline scripts. "System" sets
// nothing: the CSS follows the device. See src/utils/theme.ts and src/utils/display.ts (same keys and attributes).
try {
  const theme = localStorage.getItem('retirement-theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme)
  const display = JSON.parse(localStorage.getItem('retirement-display') || '{}')
  const root = document.documentElement
  if (display.text === 'large' || display.text === 'larger') root.setAttribute('data-text', display.text)
  if (display.contrast === true) root.setAttribute('data-contrast', 'more')
  if (display.underline === true) root.setAttribute('data-links', 'underline')
  if (display.still === true) root.setAttribute('data-motion', 'reduce')
} catch {
  // Storage blocked or an unreadable value: the default look
}
