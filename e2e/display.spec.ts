import { test as base, expect, type Page } from '@playwright/test'

// The Display menu beside the theme switch: text size, more contrast, underlined links, no animation
// (src/utils/display.ts). Runs on every device project, so the larger text is checked on the narrowest phones too.
// Contrast with the settings on is in a11y.spec.ts.

/** Fails a test if the page logs an error or the browser blocks something (the CSP must allow theme-init.js). */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (e) => problems.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error' || /Refused|violat/i.test(m.text())) problems.push(m.text())
      })
      await use(problems)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

const CALCULATORS = [
  'roth-conversion-calculator/',
  'rmd-calculator/',
  'how-long-will-my-money-last/',
  '4-percent-rule-calculator/',
  'social-security-claiming-age/',
  'kids-investment-account-calculator/',
]

const menuButton = (page: Page) => page.getByRole('button', { name: 'Display settings' })
const menu = (page: Page) => page.getByRole('group', { name: 'Display settings' })
const attributes = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    return {
      text: root.getAttribute('data-text'),
      contrast: root.getAttribute('data-contrast'),
      links: root.getAttribute('data-links'),
      motion: root.getAttribute('data-motion'),
      // Rounded: Safari reports 130% of 16px as 20.799999px
      fontSize: Math.round(parseFloat(getComputedStyle(root).fontSize) * 10) / 10,
    }
  })
// Before the page exists, Firefox refuses localStorage ("The operation is insecure"); the script runs again on the page
const saveChoice = (v: string) => {
  try {
    localStorage.setItem('retirement-display', v)
  } catch {
    // The first blank page
  }
}
const fitsScreen = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)

test('each setting applies at once, survives a reload and Reset clears them', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  expect(await attributes(page)).toEqual({ text: null, contrast: null, links: null, motion: null, fontSize: 16 })

  await menuButton(page).click()
  await expect(menu(page)).toBeVisible()
  // The visible label, as a person would tap it (the radio itself is visually hidden)
  await menu(page).getByText('Larger', { exact: true }).click()
  await menu(page).getByText('More contrast').click()
  await menu(page).getByText('Underline links').click()
  await menu(page).getByText('Stop animations').click()
  const allOn = { text: 'larger', contrast: 'more', links: 'underline', motion: 'reduce', fontSize: 20.8 }
  expect(await attributes(page)).toEqual(allOn)

  // Set again before the first paint (theme-init.js), and the menu shows what's on
  await page.reload()
  expect(await attributes(page)).toEqual(allOn)
  await menuButton(page).click()
  await expect(menu(page).getByRole('radio', { name: 'Larger' })).toBeChecked()
  await expect(menu(page).getByRole('checkbox', { name: /More contrast/ })).toBeChecked()

  await menu(page).getByRole('button', { name: 'Reset' }).click()
  expect(await attributes(page)).toEqual({ text: null, contrast: null, links: null, motion: null, fontSize: 16 })
  expect(await page.evaluate(() => localStorage.getItem('retirement-display'))).toBeNull()
  await expect(menuButton(page)).toBeFocused()
})

test('Esc closes the menu and puts focus back on its button', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', "Safari doesn't move focus with Tab by default")
  await page.goto('./')
  await menuButton(page).click()
  await page.keyboard.press('Tab')
  await expect(menu(page).getByRole('radio', { name: 'Normal' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu(page)).toHaveCount(0)
  await expect(menuButton(page)).toBeFocused()
})

test('underlines links that are otherwise plain, and leaves the header tabs alone', async ({ page }) => {
  await page.addInitScript(saveChoice, '{"underline":true}')
  await page.goto('./')
  const decoration = (link: ReturnType<Page['locator']>) => link.evaluate((a) => getComputedStyle(a).textDecorationLine)
  // The calculator cards at the foot of the planner have no underline of their own
  expect(await decoration(page.locator('footer nav[aria-label="Free calculators"] a').first())).toBe('underline')
  expect(await decoration(page.locator('header nav a').first())).toBe('none')
  // The title link in the header is plain text, so it is underlined too
  expect(await decoration(page.locator('header h1 a'))).toBe('underline')
})

test.describe('the larger text fits the screen', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(saveChoice, '{"text":"larger"}')
  })

  test('the planner, with the example plan', async ({ page }) => {
    await page.goto('./')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.getByRole('button', { name: 'Explore an example plan' }).click()
    await expect(page.locator('svg.recharts-surface')).toHaveCount(2, { timeout: 30_000 })
    expect(await fitsScreen(page)).toBe(true)
    await page.goto('./#compare')
    await expect(page.locator('#root')).toContainText('Each scenario is your plan with a few changes', { timeout: 15_000 })
    expect(await fitsScreen(page)).toBe(true)
  })

  for (const path of CALCULATORS) {
    test(path, async ({ page }) => {
      await page.goto(`./${path}`)
      await expect(page.locator('section[aria-label="Results"]')).toBeVisible()
      await expect(menuButton(page)).toBeVisible()
      expect(await fitsScreen(page)).toBe(true)
    })
  }
})

test('the menu stays under its button when the text size changes', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await menuButton(page).click()
  await menu(page).getByText('Larger', { exact: true }).click()
  // The header grows and moves with the text, without a resize or scroll
  await expect(async () => {
    const button = (await menuButton(page).boundingBox())!
    const panel = (await menu(page).boundingBox())!
    expect(Math.abs(panel.y - (button.y + button.height + 8))).toBeLessThan(2)
  }).toPass()
})

test('on a short screen the menu stays on screen and every option can be reached', async ({ page }) => {
  await page.addInitScript(saveChoice, '{"text":"larger"}')
  await page.goto('./')
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.width, height: 300 })
  await menuButton(page).click()
  await expect(menu(page)).toBeVisible()
  const panel = (await menu(page).boundingBox())!
  expect(panel.y + panel.height).toBeLessThanOrEqual(300)
  // The last option is below the fold of the panel: it scrolls inside
  await menu(page).getByText('Stop animations').click()
  expect((await attributes(page)).motion).toBe('reduce')
})

test('printing keeps the normal text size', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', "The installed Firefox ignores Playwright's print emulation (matchMedia('print') stays false)")
  await page.addInitScript(saveChoice, '{"text":"larger"}')
  await page.goto('./')
  expect((await attributes(page)).fontSize).toBe(20.8)
  await page.emulateMedia({ media: 'print' })
  expect(await page.evaluate(() => ({ print: matchMedia('print').matches, screen: matchMedia('screen').matches }))).toEqual({ print: true, screen: false })
  await expect.poll(async () => (await attributes(page)).fontSize).toBe(16)
})

test('with animations stopped, a loading placeholder gets a dashed edge instead of pulsing', async ({ page }) => {
  await page.addInitScript(saveChoice, '{"still":true}')
  await page.goto('./')
  const style = await page.evaluate(() => {
    const el = document.createElement('div')
    el.className = 'animate-pulse'
    document.body.append(el)
    const s = getComputedStyle(el)
    return { animation: s.animationName, outline: s.outlineStyle }
  })
  expect(style).toEqual({ animation: 'none', outline: 'dashed' })
})
