# Project Structure

Retirement Planner is a single-page web app built with **Vite + React + TypeScript**.
All calculations run in the browser and plans are saved to `localStorage`, so there is no backend.
It is hosted at **https://willitlast.app** (Cloudflare) and deployed automatically on every push to `main`.

```
retirement/
├── .github/
│   └── workflows/
│       └── deploy.yml           # CI: install → lint → test → build → publish to GitHub Pages and willitlast.app
├── public/                      # Static files copied as-is into the build
│   ├── favicon.svg
│   ├── theme-init.js            # Applies a saved Light or Dark choice and the display settings before the first paint (a file: the CSP blocks inline scripts)
│   ├── _headers                 # Security headers for willitlast.app (Cloudflare)
│   └── robots.txt               # Allows all crawlers, points to the sitemap (sitemap.xml is generated at build time)
├── src/
│   ├── engine/                  # Pure calculation code. No React, no browser APIs.
│   │   ├── config/
│   │   │   ├── taxYear.ts       # TAX_CONFIG: the tax year's limits, SS, RMD table, brackets, IRMAA, source links and review
│   │   │   │                    #   date. The one file to update each year (YEARLY_UPDATE.md); pages read from it too
│   │   │   └── stateRules.ts    # STATE_TAX_RULES + STATE_RULES_YEAR, GENERATED from the Tax Foundation table; regenerate
│   │   ├── types.ts             # Plan, Account, YearResult, ProjectionResult
│   │   ├── projection.ts        # Year-by-year simulation per account (simulatePath) + average-return projection
│   │   ├── accounts.ts          # Account type → tax bucket, withdrawal order, proportional withdrawals
│   │   ├── accounts.test.ts
│   │   ├── rmd.ts               # RMD start age (73/75) + Uniform Lifetime Table
│   │   ├── rmd.test.ts
│   │   ├── taxes.ts             # Federal income tax + taxable Social Security
│   │   ├── taxes.test.ts
│   │   ├── returns.ts           # Median (typical) return from average return + volatility
│   │   ├── irmaa.ts             # Medicare income surcharges (CMS tiers from TAX_CONFIG)
│   │   ├── longTermCare.ts      # Optional long-term care cost period (and stress-test defaults)
│   │   ├── safeSpending.ts      # "How much can I safely spend?" (bisection over the Monte Carlo)
│   │   ├── phaseC.test.ts       # Fees/mix, spousal benefits, long-term care, safe spending
│   │   ├── phaseD.test.ts       # Roth earnings before 59½, Social Security that starts before retiring
│   │   ├── phaseB.test.ts       # IRMAA and Roth conversion tests
│   │   ├── contributions.ts     # IRS contribution-limit warnings (TAX_CONFIG year) (401(k), IRA, HSA; age catch-ups)
│   │   ├── phaseA.test.ts       # Typical returns, early-withdrawal penalty, capital gains/NIIT, limits
│   │   ├── stateTax.ts          # State income tax (brackets, deductions, retirement exemptions, SS)
│   │   ├── stateTax.test.ts
│   │   ├── survivor.ts          # Couples: household by age (widowed, tax status, people), Social Security
│   │   ├── survivor.test.ts
│   │   ├── healthcare.ts        # Healthcare cost by age (pre-Medicare vs Medicare, per person)
│   │   ├── healthcare.test.ts   # Also covers HSA medical-first and non-medical tax/penalty
│   │   ├── income.ts            # Other income streams (annuity, pension, work, rental) by age
│   │   ├── income.test.ts
│   │   ├── bigExpenses.ts       # Big expenses (college, wedding, other): timing by your or a child's age, cost by year
│   │   ├── bigExpenses.test.ts
│   │   ├── annuity.ts           # Buying an annuity: payout-rate estimate, taxable share (exclusion ratio)
│   │   ├── annuity.test.ts
│   │   ├── scenarios.ts         # Scenario overrides + stress tests (crash, high inflation) as market adjustments
│   │   ├── scenarios.test.ts
│   │   ├── evaluate.ts          # evaluatePlan: validate + projection + Monte Carlo → headline results
│   │   ├── evaluate.test.ts
│   │   ├── projection.test.ts
│   │   ├── monteCarlo.ts        # 1,000 random market histories → success rate + percentile bands
│   │   ├── monteCarlo.test.ts
│   │   ├── random.ts            # Seeded random numbers (repeatable results)
│   │   ├── validation.ts        # Input checks (age order, ranges); results hidden until valid
│   │   ├── validation.test.ts
│   │   ├── testFixtures.ts      # Shared sample plans for tests
│   │   ├── evals/               # Engine evals: 23 fixed plans (cases.ts) checked against saved results (golden.json)
│   │   ├── socialSecurity.ts    # Benefit adjustment for claiming at ages 62–70
│   │   ├── socialSecurity.test.ts
│   │   └── index.ts             # Public exports of the engine
│   ├── sim/                     # Simulations in background Web Workers
│   │   ├── tasks.ts             # Task types + runTask (Monte Carlo, evaluatePlan, safe spending)
│   │   ├── simulation.worker.ts # Worker entry: runs one task at a time
│   │   ├── pool.ts              # Up to 4 workers; queued tasks superseded per group; background priority; main-thread fallback
│   │   ├── pool.test.ts
│   │   ├── useSimulation.ts     # React hooks: run tasks when inputs change, keep last result while updating
│   │   └── sim.test.ts
│   ├── ai/                      # "Ask Claude" assistant (Claude API, called from the browser)
│   │   ├── chat.ts              # Streaming tool-use loop: append-only history, fallbacks, caching, errors
│   │   ├── chat.test.ts         # Loop tested with a fake fetch replaying streamed responses
│   │   ├── prompt.ts            # Model id, frozen system prompt, plan snapshot
│   │   ├── tools.ts             # Read-only tools: get_plan_results, run_what_if (run the engine locally)
│   │   ├── tools.test.ts
│   │   ├── toolNotes.ts         # Plain-language notes for tool calls shown in the chat
│   │   ├── toolNotes.test.ts
│   │   ├── apiKey.ts            # Visitor's own API key: sessionStorage, or localStorage if remembered
│   │   └── chatStore.ts         # In-memory conversation (not saved)
│   ├── store/
│   │   ├── planStore.ts         # Zustand store: plan, localStorage persistence + migrations, clear/example/import/undo
│   │   ├── planStore.test.ts
│   │   ├── planFile.ts          # JSON backup: export, and import with upgrade + validation
│   │   ├── move.ts              # Carries a saved plan from the old github.io address to willitlast.app
│   │   ├── move.test.ts
│   │   ├── uiPrefs.ts           # View preferences (Basic/Advanced, open sections, guided setup), saved apart from the plan
│   │   └── planFile.test.ts
│   ├── components/              # Reusable UI pieces
│   │   ├── AnnuitySection.tsx   # Annuity purchase inputs + estimated payout
│   │   ├── GettingStarted.tsx   # Checklist shown until the essentials are filled in
│   │   ├── OutcomeComparison.tsx# Two simulations side by side (annuity, survivor, Roth conversion panels)
│   │   ├── RothConversionSection.tsx    # "Tax strategy": Roth conversion settings
│   │   ├── LongTermCareSection.tsx      # Optional long-term care need
│   │   ├── SafeSpendingPanel.tsx        # Safe spending for a target chance, with "Use this" 
│   │   ├── HeatmapPanel.tsx     # Chance of success by retirement and claiming age: table of buttons, Apply, Undo, color key
│   │   ├── HeatmapTakeaway.tsx  # Above the chart: the plan's result and the closest combination that reaches strong
│   │   ├── HeatmapSelection.tsx # The selected square against the plan, with Apply and Compare
│   │   ├── HeatmapNotes.tsx     # Under the chart: what the numbers assume and how far to trust them
│   │   ├── RothConversionComparison.tsx # With vs. without conversions, incl. lifetime tax + IRMAA, after-tax left
│   │   ├── AnnuityComparison.tsx# Success rate and money left, with vs. without the annuity
│   │   ├── SurvivorComparison.tsx# Both live vs. one dies at the chosen age
│   │   ├── SurvivorSection.tsx  # Couples: "If one of you dies first" inputs
│   │   ├── ScenarioChart.tsx    # Median savings by age per scenario, de-collided end labels (wide screens)
│   │   ├── BucketChart.tsx      # Stacked balance by account type (pre-tax, Roth, taxable, cash, HSA)
│   │   ├── IncomeList.tsx       # Other income cards (amount, ages, inflation, taxable share)
│   │   ├── BigExpenseList.tsx   # Big expense cards (college type and 529, wedding, other)
│   │   ├── NumberField.tsx      # Number / percent inputs (keeps typed text; money shows "450,000"; optional ⓘ)
│   │   ├── InfoTip.tsx          # ⓘ explanation: hover, focus or tap; Esc closes; kept inside the screen
│   │   ├── Footer.tsx           # Disclaimer, privacy statement, data sources
│   │   ├── QuickStart.tsx       # Guided setup: 5 steps for a first visit (edits a draft, saves on finish)
│   │   ├── VerdictPanel.tsx     # Plain-language verdict + "what would help most" (each change simulated)
│   │   ├── PlanForm.tsx         # All plan inputs (age, accounts, income, assumptions)
│   │   ├── PlanToolbar.tsx      # Clear / Load example / Export / Import, Undo bar, import errors
│   │   ├── ProbabilityChart.tsx # Monte Carlo bands (10–90th, 25–75th) + median line
│   │   ├── LazyCharts.tsx       # Loads ProbabilityChart and BucketChart after first paint (the charting library is the biggest download)
│   │   ├── StatCard.tsx         # Headline number tiles
│   │   ├── styles.ts            # Shared button (PRIMARY, SECONDARY) and tab (tabClass) styles; use these for new buttons
│   │   ├── Logo.tsx             # The logo: public/favicon.svg itself (calculator pages use the {{LOGO}} token)
│   │   ├── ScrollRegion.tsx     # Scrolling table box: focusable and labelled only while it overflows
│   │   ├── StateField.tsx       # State picker + how the state taxes retirees + partial exemption amount
│   │   ├── StateSelect.tsx      # Type-to-filter state list, with an optional "no state" choice
│   │   ├── Calculators.tsx      # Header "Free calculators" menu + the footer's grid of calculator cards
│   │   ├── DisplayMenu.tsx      # Display settings beside the theme switch: text size, more contrast, underline links, stop animations
│   │   ├── Disclaimer.tsx       # Bold disclaimer at the top of every page; the full text on the printed summary
│   │   ├── Icons.tsx            # Small decorative line icons
│   │   ├── ThemeSwitch.tsx      # System / Light / Dark radio buttons, in every page's header
│   │   ├── usePopover.ts        # Open/close and placement for a button's panel (Free calculators and Display menus)
│   │   ├── SuccessGauge.tsx     # Half-circle dial for the chance the money lasts, colored by verdict
│   │   ├── WatchOuts.tsx        # Tax and Medicare points worth a look (also used by the printed summary)
│   │   ├── WhatIfPanel.tsx      # Sliders for the biggest levers with a live dial; nothing changes until Apply
│   │   ├── LegalSection.tsx     # Numbered section for the terms and privacy pages
│   │   └── YearTable.tsx        # Year-by-year table: average returns, by account type, or simulation range
│   ├── pages/
│   │   ├── Dashboard.tsx        # "My plan": form + results (stat cards, charts, yearly table)
│   │   ├── Scenarios.tsx        # "Compare scenarios": up to 3 what-ifs side by side with your plan
│   │   ├── Summary.tsx          # "Print summary": one report (results, chart, scenarios, inputs, milestones)
│   │   ├── Ask.tsx              # "Ask Claude": API key entry and chat (src/ai/)
│   │   ├── Terms.tsx            # Full disclaimer and terms of use
│   │   └── Privacy.tsx          # Privacy policy (#privacy); linked from every footer's Terms of Use / Privacy Policy row
│   ├── seo/                     # Standalone calculator pages that bring search traffic to the planner
│   │   ├── mountThemeSwitch.tsx # Fills a calculator page's #theme-switch placeholder (theme switch + Display menu)
│   │   ├── incomeTax.ts         # Shared: extra federal/state tax, bracket room and IRMAA from added retirement income
│   │   ├── rothConversion.ts    # Roth conversion math: fill-a-bracket amounts, convert-vs-not break-even
│   │   ├── rothConversion.test.ts
│   │   ├── RothCalculator.tsx   # The interactive Roth calculator
│   │   ├── rothPage.tsx         # Entry for roth-conversion-calculator/index.html
│   │   ├── rmd.ts               # RMD math: this year's RMD, deadline, year-by-year projection, tax on the RMD
│   │   ├── rmd.test.ts
│   │   ├── RmdCalculator.tsx    # The interactive RMD calculator
│   │   ├── rmdPage.tsx          # Entry for rmd-calculator/index.html
│   │   ├── moneyLast.ts         # How long savings last: typical path, 1,000 simulated markets (the planner's market
│   │   │                        #   model), spending that lasts to an age
│   │   ├── moneyLast.test.ts
│   │   ├── MoneyLastCalculator.tsx
│   │   ├── moneyLastPage.tsx    # Entry for how-long-will-my-money-last/index.html
│   │   ├── fourPercent.ts       # 4% rule: first-year spending, chance a rate lasts (the money-last page's markets),
│   │   │                        #   the rate that lasts in 9 of 10 markets, rate × years success table
│   │   ├── fourPercent.test.ts
│   │   ├── FourPercentCalculator.tsx
│   │   ├── fourPercentPage.tsx  # Entry for 4-percent-rule-calculator/index.html
│   │   ├── claimingAge.ts       # Social Security claiming age: benefit at 62–70, lifetime totals, break-even ages
│   │   ├── claimingAge.test.ts
│   │   ├── ClaimingAgeCalculator.tsx
│   │   ├── claimingAgePage.tsx  # Entry for social-security-claiming-age/index.html
│   │   ├── kidsAccount.ts       # Children's federal investment accounts: value at 18 and later, 1,000 markets,
│   │   │                        #   contribution caps and the federal deposit (rules in TAX_CONFIG.kidsAccount)
│   │   ├── kidsAccount.test.ts
│   │   ├── KidsAccountCalculator.tsx
│   │   ├── kidsAccountPage.tsx  # Entry for kids-investment-account-calculator/index.html
│   │   └── pages.test.ts        # Guards: tokens filled, no typed-in tax years, no-transform header for every page
│   ├── utils/
│   │   ├── buckets.ts           # Account-type labels and chart colors
│   │   ├── calculators.ts       # The list of calculator pages (name, path, blurb, icon)
│   │   ├── heatmap.ts           # Heatmap: which ages to test, each cell's plan and change, color bands, the rule for small differences
│   │   ├── socialSecurityNotes.ts # The shared wording of what an ssa.gov estimate assumes, and who stops work before 67
│   │   ├── heatmap.test.ts
│   │   ├── levers.ts            # "What would help most" changes to test, and verdictFor with the two verdict lines (STRONG_PCT, BORDERLINE_PCT)
│   │   ├── levers.test.ts
│   │   ├── quickStart.ts        # Guided setup: blank-plan check, totals per account type and writing them back
│   │   ├── quickStart.test.ts
│   │   ├── scenarioPresets.ts   # One-click what-ifs (retire earlier/later, spend less, SS at 70, stress tests)
│   │   ├── scenarioPresets.test.ts
│   │   ├── labels.ts            # Account/income type labels + plain-language scenario descriptions
│   │   ├── labels.test.ts
│   │   ├── theme.ts             # Reads, saves and applies the System / Light / Dark choice (localStorage, data-theme on <html>)
│   │   ├── display.ts           # Reads, saves and applies the display settings (data-text, data-contrast, data-links, data-motion on <html>)
│   │   ├── states.ts            # State names and codes, and matching typed text for StateSelect
│   │   ├── states.test.ts
│   │   ├── watchOuts.ts         # Tax and Medicare points in the typical-returns projection; mayUseRothEarly, assumesRothContributions
│   │   ├── watchOuts.test.ts
│   │   └── format.ts            # Currency formatting
│   ├── App.tsx                  # App shell: header (title, theme switch, tabs #plan / #compare / print / #ask marked
│   │                            #   Beta, one-sentence promise with its Ask Claude exception) + footer
│   ├── main.tsx                 # React entry point; redirects the old github.io address to willitlast.app, reloads once after a deploy
│   └── index.css                # Tailwind + dark-mode variant (device or chosen theme, off inside .paper), chart tokens, print styles
├── index.html                   # HTML entry for the planner
├── roth-conversion-calculator/
│   └── index.html               # Calculator page: guide text in plain HTML (crawlable), calculator mounts in #calculator.
│                                #   {{YEAR}}-style tokens, tax tables and <!--SOURCE key: …--> links are filled at build time
├── rmd-calculator/
│   └── index.html               # RMD page (same tokens, plus <!--UNIFORM_TABLE-->)
├── how-long-will-my-money-last/
│   └── index.html               # "How long will my money last?" page
├── 4-percent-rule-calculator/
│   └── index.html               # 4% rule page
├── social-security-claiming-age/
│   └── index.html               # Social Security claiming age page
├── kids-investment-account-calculator/
│   └── index.html               # Children's investment account page ({{KIDS_*}} tokens)
├── build/
│   └── taxYearPages.ts          # Build plugin: the list of pages, filling their tokens from TAX_CONFIG, sitemap.xml,
│                                #   and the "next year's figures are due" warning from November 15
├── e2e/
│   ├── pages.spec.ts            # Browser checks for every page; expected numbers come from the same math the pages use
│   ├── theme.spec.ts            # The System / Light / Dark switch; also runs in a second Firefox set to a dark device
│   ├── display.spec.ts          # The Display menu; the larger text must fit every page on every device
│   └── a11y.spec.ts             # axe-core (Lighthouse's engine) WCAG 2.2 AA checks, light and dark, every page and state; again with more contrast and larger text (Chrome)
├── playwright.config.ts         # Devices, the local preview server, and the --live mode for willitlast.app
├── scripts/                     # Regenerate state tax rules from the Tax Foundation table (scripts/README.md)
├── vite.config.ts               # Vite + Tailwind + Vitest config. `base` = "/retirement/" for Pages, or `BASE_PATH` env.
├── package.json                 # Scripts: dev, build, test, lint, preview
├── PROJECT_STRUCTURE.md         # This file
├── YEARLY_UPDATE.md             # Checklist for moving to next year's tax figures (a GitHub issue reminds each Nov 15)
└── README.md                    # What the app does + how to run it
```

## Design rules

1. **Engine stays pure.** Everything in `src/engine/` is plain TypeScript functions: input in, numbers out.
   This makes the math easy to unit-test, and later features (Monte Carlo, AI assistant) can reuse it.
2. **Yearly numbers live in one place.** Contribution limits, ages and brackets go in `engine/config/<year>.ts`,
   never hard-coded in components.
3. **Today's dollars in the UI.** Users enter amounts in today's dollars; the engine inflates them internally
   and reports both nominal and inflation-adjusted values.
4. **New visitors start blank.** Personal fields (ages, spending, Social Security, accounts, income) start empty;
   0 is shown as an empty field. Model assumptions, healthcare estimates and claiming at 67 stay filled in.
   Pages show a getting-started checklist (`missingEssentials`) until age, retirement age, plan-to age and
   spending are entered. **Load example** fills a sample plan; **Clear all** returns to blank.
5. **Public-ready form.** Basic mode (default) shows you, accounts, and spending & Social Security; Advanced adds
   the rest. Sections collapse to a one-line summary; Basic mode lists advanced settings that are still in effect.
   Explanations live in ⓘ tips rather than paragraphs. New accounts are named after their type ("401(k) 2") and
   renamed when the type changes, unless you typed a name. "Reset" returns to a blank plan (with Undo).
   A blank plan (including after Reset) opens the guided setup (age, state, savings, spending, Social
   Security); the toolbar's "Guided setup" reopens it anytime. Savings show combined totals per account type;
   a changed type is merged into one account (match and cost basis combined), so nothing is counted twice.
   Results open with a verdict and up to four tested levers (`utils/levers.ts`): retire 2 years later, spend
   10% less, claim at 70, guardrails. They're built from the Compare presets, start once the main result is
   ready, and each result carries its own label and baseline, so a late result can't show under the wrong
   label. Gains under 2 points are hidden.
6. **Data stays local.** No accounts, no server. The plan lives in the browser (`localStorage` key `retirement-plan`).
   The one exception is **Ask Claude** (in the menu, marked Beta): with the visitor's own API key, the plan is sent
   to api.anthropic.com when they ask a question. The header (in the same sentence as the
   promise), footer, terms, privacy policy and the Ask page all say so. Keep them in step when storage or Ask changes.
   **Export** saves a JSON backup; **Import** restores one (older versions are upgraded, bad files are rejected
   with a reason, and Undo brings back the previous plan).
7. **Changing the plan shape:** bump `PLAN_VERSION` in `planStore.ts` and add a step to `migratePlanState`.
   Both saved browser data and backup files go through the same migration.

## Timing rules

One row per year; the age is your age at the **start** of that year.

1. **RMDs** (from age 73, or 75 if born 1960+) come out of pre-tax accounts at the start of the year,
   using the start-of-year pre-tax balance and the IRS Uniform Lifetime Table. This applies even while working.
2. **Retired years:** spending (including healthcare) not covered by income is withdrawn at the start of the
   year: the RMD first, then the **HSA for healthcare costs**, then **cash → taxable → pre-tax → Roth → HSA**,
   split proportionally across accounts of the same type.
   RMD money you don't need is reinvested in a taxable account (a hidden one is created if you have none).
3. **Federal income tax** (retired years) is added to what must be withdrawn, and solved iteratively because
   pre-tax withdrawals are themselves taxable. See "How taxes work" below.
4. **Growth:** every account grows for the year. Cash earns inflation; everything else earns the market return.
5. **Working years:** contributions are added at year end. HSA contributions stop at 65 (Medicare).
- **"Savings at retirement"** and the chart both use the balance at the start of each age.
- Amounts are entered in today's dollars and rise with inflation (the realized inflation path in simulations).
- **Other income** (annuities, pensions, part-time work, rental) counts in retired years between its start and end
  ages. "Rises with inflation" amounts are in today's dollars; fixed amounts are the actual dollars paid and lose
  buying power over time. Only the taxable share is taxed.
- **Income surplus:** income beyond spending and tax is reinvested in a taxable account.
- **Buying an annuity** (at or after retirement): the premium (today's dollars, inflated to the purchase year)
  leaves pre-tax or after-tax savings at the start of the purchase year; payments start that year, for life.
  Payout = premium × payout rate (your quote, or an estimate by age; ×0.88 joint, ×0.72 inflation-adjusted).
  Pre-tax-funded payments are fully taxable; after-tax-funded ones are taxed only on the earnings part (IRS
  exclusion ratio with Table V life expectancy). No refund/period-certain options; nothing passes to heirs.
  The dashboard runs the simulation with and without it to show the trade-off.
- Birth year is estimated as current year − age (used for the RMD start age).

## How taxes work

- **Taxed as income:** pre-tax withdrawals (including the whole RMD, even the part reinvested), the taxable share of other income,
  and the taxable part of Social Security (IRS provisional-income test, up to 85%).
- **Brokerage accounts:** each tracks its cost basis (user-entered; empty = same as balance). Sales realize gains
  above basis proportionally; a 1.5% qualified-dividend yield is taxed each retirement year and reinvested (raising
  basis). Gains and dividends are taxed at 0/15/20% stacked on ordinary income (thresholds from
  `TAX_CONFIG.capitalGains`), plus the 3.8% NIIT above $200k / $250k MAGI. States tax them as ordinary income.
- **Early withdrawals:** pre-tax withdrawals before 59½ owe a 10% penalty (the year you turn 59 is treated as after
  59½). Rule of 55: 401(k)s are penalty-free if you retire at 55+, and are used before penalized pre-tax money.
- **HSA:** tax-free when it pays healthcare costs. HSA money used for other spending is taxed as income,
  plus a 20% penalty before 65.
- **Not taxed:** cash withdrawals, the cost-basis part of brokerage sales, Roth contributions at any age, and Roth
  earnings from 59½.
- **Roth before 59½:** each Roth account tracks what was contributed (`costBasis`; empty means today's balance, as for
  a brokerage account). Your own later contributions and any conversions add to it; a match and growth don't.
  Withdrawals use contributions first, across all Roth accounts together. Earnings taken out before 59½ are taxed as
  ordinary income plus the 10% penalty. The five-year waits (on conversions, and on a first Roth) aren't modeled. The
  results and the printed summary say when a plan retiring before 59 has a Roth account with no contributions entered
  (`assumesRothContributions`), because the balance then counts as all contributions.
- **Deductions:** standard deduction, the extra 65+ deduction, and the temporary $6,000 senior deduction
  (2025–2028, phased out above $75k/$150k).
- **Filing status:** single or married filing jointly (the spouse is assumed to be the same age).
- Brackets and deductions rise with inflation; the Social Security thresholds don't (as in the law).
- **State income tax:** the plan's state (or none). Starts from federal ordinary income, removes retirement
  income in states that fully exempt it (IL; IA from 55; MS and PA from about 59) or the user's per-person
  exemption amount otherwise, adds federally taxable Social Security in the 8 states that tax it (CO, CT, MN, MT,
  NM, RI, UT, VT; their own exemptions aren't modeled), subtracts the state standard deduction and exemptions,
  applies the 2026 brackets and subtracts credits. Brackets are indexed with inflation (not all states do).
  Data: `config/stateRules.ts`, generated from the Tax Foundation's table for the tax year.
- **Social Security while still working:** a benefit counts from its claiming age, retired or not. Before full
  retirement age, each person's pay (`annualPay`, `spouseAnnualPay`) above `socialSecurity.earningsLimit` withholds $1
  of their benefit for every $2; with no pay entered the whole benefit is assumed withheld. The months withheld raise
  the benefit from full retirement age, as if it had been claimed that much later. What is received while working is
  taxed as the extra federal and state tax it adds on top of pay (22% of the taxable 85% when pay isn't entered), and
  the rest is reinvested. Not modeled: the higher limit in the year you reach full retirement age, and withholding of
  a spouse's top-up on the worker's record.
- **Not modeled:** local/city tax, state income-based phase-outs, credits, and tax on pay during working years
  (withdrawals for big expenses and benefits received while working are taxed; see above and "Big expenses").

## Couples and survivors

- Married filing jointly: each spouse has their own **age** (`spouseCurrentAge`), Social Security amount and
  **claiming age** (`spouseClaimAge`). The timeline runs on your age; tables show "you / spouse". You retire
  together at your retirement age, and the plan runs until the **younger** spouse reaches the plan-to age
  (`planEndAge`).
- Each benefit starts when that spouse reaches their claiming age. **Spousal top-up:** if one spouse's full
  benefit is under half of the other's, they get the difference once both have claimed, reduced if started
  before 67 (25/36% per month for 36 months, 5/12% beyond: 65% at 62); no delayed credits on the top-up. Healthcare (pre-Medicare vs. Medicare) and the
  65+ federal deductions follow each living person's own age.
- Optional **survivor modeling**: `survivor.whoDies` dies at `survivor.firstDeathAge` (their own age). The
  survivor gets the larger of their own benefit and an SSA-style **survivor benefit** (`survivor.ts`):
  - the deceased's benefit, at least 82.5% of their full benefit if they claimed early; if they died before
    claiming, their full benefit plus delayed credits earned after 67;
  - reduced if the survivor starts it before 67 (71.5% at 60);
  - started at the later of 60, the death, and the survivor's own claiming age.
  The survivor spends `survivor.spendingShare`, pays healthcare for one, receives each income stream at its
  `survivorShare`, and files **single** (federal and state) from the next year.
- The dashboard compares both living vs. the early death; scenarios (`overrides.survivorDeathAge`, 0 = both live)
  and Ask Claude (`run_what_if.survivorDeathAge`) can test other ages.
- Simplified: one household retirement date; income-stream, annuity and RMD ages use your age; full retirement age
  is 67 for both.

## Spending rules and safe spending

- **Fixed** (default): spending rises with inflation only.
- **Guardrails** (simplified Guyton–Klinger): the starting withdrawal rate (spending not covered by income ÷
  savings) is set in the first retired year with Social Security flowing. If the rate rises more than 20% above
  it, spending (not healthcare) is cut 10%, never below the floor (default 75%) and not in the plan's last 15
  years; if it falls more than 20% below, cuts are restored 10% at a time, never above the plan. Because spending
  never exceeds the plan, guardrails can only help the chance of success. The Monte Carlo reports how often a cut
  happens and the lowest spending in poor markets.
- **Safe spending:** bisection over the same seeded simulations finds the highest spending (to $500) with at
  least the target chance; "Use this" applies it. Ask Claude has the same as the `find_safe_spending` tool.

## Long-term care

- Optional: one person (couples choose who) needs care for `years` from their `startAge`, at `annualCost` per
  year in today's dollars, growing with healthcare costs and added to healthcare (HSA pays first). No cost after
  that person's death in the survivor scenario.
- The **long-term care stress test** (scenarios, Ask Claude) turns it on with the plan's settings, or $100K/yr for
  3 years from 85.

## Big expenses

- Optional costs of three kinds: **college**, **wedding** and **other** (a car, a down payment, a renovation). Each
  starts at your age, or at a child's age for an expense tied to a child, and lasts `years` (at least one).
- Amounts are in today's dollars and rise with inflation plus the expense's own `excessInflation`. A college type
  (`collegeType`) uses the current figure in `TAX_CONFIG.bigExpenses`, not the amount saved when it was picked;
  typing your own cost leaves the preset.
- **529:** a college expense is paid from its 529 first, tax-free. The 529 grows like your investments and gets
  `yearly529` until college starts or you retire, whichever comes first. Anything left over is the child's and isn't
  counted.
- **In retirement:** the cost is added to spending and paid in the usual withdrawal order. Guardrails never cut it,
  and it never triggers a guardrail cut.
- **Before retirement:** the cost comes out of savings in the same order. Unlike other working-year withdrawals, these
  are taxed: pre-tax money at a flat 22% (plus the 10% penalty before 59½) and brokerage gains at a flat 15%
  (`WORKING_YEARS_ORDINARY_RATE`, `WORKING_YEARS_GAINS_RATE`). Roth contributions come out tax-free; Roth earnings
  before 59½ are taxed like pre-tax money. A watch-out reports what these years take from retirement accounts, because lifetime tax counts retired
  years only.
- Validation flags an expense that starts after the plan ends, or one with no start age.

## Healthcare

- Applies only in retirement (employer coverage is assumed while working).
- Two per-person yearly costs in today's dollars: **before Medicare** (if you retire before 65) and
  **on Medicare** (65+). Married filing jointly counts two people of the same age.
- Costs rise with inflation **plus** an extra medical inflation rate (default 2%).
- "Yearly spending" excludes healthcare. Not modeled yet: ACA subsidies.

## Scenarios

- A scenario stores only **overrides** of the base plan (retirement age, spending, Social Security claim age,
  annuity on/off) plus an optional **stress test**; everything else follows the base plan, including later edits.
  Setting a value back to the base plan's clears the override.
- **Stress tests** adjust every simulated year: *crash* forces a −30% return in the first retirement year;
  *high inflation* adds 3 points to inflation for the first 10 retirement years.
- Each scenario runs its own Monte Carlo; up to 3 scenarios. Scenarios are saved with the plan and in backups.
- Each scenario has a fixed color **slot** (1–3) chosen at creation, so removing one never repaints the others;
  your plan is always slot 0.

## Retirement and claiming age heatmap

- On "My plan", closed by default: **Try every retirement and Social Security age**. Its simulations only run while
  it's open. Hidden without a Social Security benefit of your own, like the what-if slider.
- Columns run from your age to 70 (or the year before the plan ends), rows from 62 to 70, leaving out claiming ages
  already past. Your plan's own ages are always included, and a young plan shows at most 16 columns around its
  retirement age. A full grid is 144 cells at 1,000 runs each: about 5 seconds on a desktop with 4 workers.
- Each cell is built like a Compare scenario (`applyScenario`), so an annuity bought at retirement moves with it. A
  combination `validatePlan` rejects shows "–". Your plan's cell is the plan itself, so it matches the headline.
- **Background priority:** cells wait behind every other queued simulation, so editing the plan never waits for the
  grid, and queued cells are dropped when the plan changes or the panel closes (`useBackgroundSimulations`). While
  it recalculates, cells keep their earlier numbers until each new one arrives.
- **Colors** change at the verdict's 70% and 85% lines (read from `levers.ts`), plus 50% and 95%. Teal and orange rather than green and red,
  for colorblind readers; every cell also shows its number. Selecting a cell shows its gain or loss against the plan,
  with **Apply** (only the moved ages, onto the latest plan) and **Compare**.
- **Benefits starting while you still work (yours or your spouse's):** counted, with the earnings limit and tax on top
  of pay (see "How taxes work"). A note under the chart says whether the cells used the plan's pay or assumed the
  benefits withheld, and selecting such a cell points to it.
- **Limits stated under the chart** (`HeatmapNotes`): every cell uses the plan's Social Security amounts, though an
  ssa.gov estimate assumes earning until 67. A note appears when any cell has you, or a younger spouse with a benefit,
  stopping work before 67 (`stopsEarningEarly`), and on selecting such a cell. When the plan itself stops early, the note
  adds that an amount already lowered for that understates the cells that work to 67 or later. The benefit is not
  adjusted per cell.
- **Small differences** (`HEAT_NOISE_POINTS`, 3): each number is a few points uncertain at 1,000 runs (retire 68, claim
  67 on the example plan: 81–86% across eight seeds, 84.4% at 20,000 runs). Numbers are shown as simulated, and a cell
  within 3 points of the plan is called "about the same": no gain, loss or encouragement, even across a verdict line.
- **Encouragement** (`heatCheer`): a gain beyond the noise gets a short message, on selecting a cell and after Apply. It praises the
  result ("moves your plan from at risk to strong"), never the choice, and comes with a note about trade-offs.
- **Steady layout:** the text above the chart keeps the tallest height it has had (`useHeldHeight`), so Undo and Apply
  below it don't move when new numbers change its length.
- **Takeaway and Undo:** once every number is in, a summary gives your plan's result and the closest combination that
  reaches strong (`nearestStrong`: fewest years of change). After Apply, **Undo** restores only what that Apply changed,
  until the plan changes again.
- Couples: the grid moves your claiming age; your spouse's stays fixed and you retire together.

## Printable summary

- `#summary` renders a report on a "paper" that is always light (Tailwind's `dark:` variant is disabled inside
  `.paper`, and chart tokens are reset to light values), so it prints the same in any theme. A chosen Dark
  applies to screens only, so printing any other page isn't pale text on white.
- **Print / Save as PDF** uses the browser's print dialog; the app header and buttons are hidden in print,
  sections avoid page breaks, and `print-color-adjust: exact` keeps chart fills and legend swatches.

## Ask Claude (Phase 4)

- **Bring your own key:** the visitor pastes an Anthropic API key, kept in `sessionStorage` (or `localStorage` if
  "remember" is ticked). The SDK runs in the browser (`dangerouslyAllowBrowser`) and calls api.anthropic.com
  directly; there is no server. Usage is billed to the visitor's key.
- **Model:** `claude-opus-5-5`, streaming, effort `medium`, server-side refusal fallback (`fallbacks: "default"`,
  beta `server-side-fallback-2026-07-01`), automatic prompt caching of the conversation.
- **Tools run locally:** `get_plan_results` and `run_what_if` call `evaluatePlan`, so every number Claude quotes
  comes from the engine. Tools are read-only; Claude can't change the plan.
- **Append-only history:** the system prompt is frozen; the plan travels as a snapshot in the user's message and
  is re-sent only when it changes. Earlier turns are never edited (required for preserved thinking, good for caching).
- The chat is kept in memory only. The SDK is lazy-loaded with the Ask page.

## Roth conversions and IRMAA

- **IRMAA:** each person 65+ pays the CMS Part B + Part D surcharge (TAX_CONFIG year) for the household's MAGI (AGI incl.
  taxable Social Security and gains) from **two years earlier**, using that year's filing status. Years before
  retirement aren't counted (salary isn't modeled). Thresholds are indexed with inflation; amounts grow with
  healthcare costs. Surcharges are part of healthcare spending (the HSA can pay them).
- **Roth conversions** (optional): in each year of the window (default retirement → the year before RMDs),
  after spending withdrawals, pre-tax money moves to a Roth account (a hidden one is created if needed) until
  taxable ordinary income reaches the top of the chosen federal bracket. The amount is solved numerically, so the
  extra Social Security that becomes taxable is accounted for. Optionally MAGI stays under the first IRMAA
  threshold from age 63. Conversion tax is paid from savings; conversions never owe the 10% penalty.
- The dashboard compares with vs. without conversions, including lifetime tax + IRMAA and money left **after tax
  on remaining pre-tax savings** (estimated at the filled bracket), since pre-tax totals overstate what's left.

## Returns

- Return inputs are **average** (arithmetic) yearly returns. The Monte Carlo draws lognormal returns with that
  average. The "typical returns" projection uses the **median** return, (1 + mean) / √(1 + σ² / (1 + mean)²) − 1,
  so it tracks the middle of the simulation instead of beating it.
- **Fees:** `annualFee` comes off invested accounts every year ((1 + return) × (1 − fee)); cash isn't charged.
- **Investment-mix presets** (100/0 … 20/80 stocks/bonds) fill return and volatility from illustrative long-run
  assumptions in `returns.ts` (stocks 8.5% / 17%, bonds 4.5% / 6%, correlation 0.1); users can override.
- Contribution limits are checked against the IRS limits in TAX_CONFIG (warnings only; the plan uses what you enter).

## Background simulations

- Monte Carlo runs, plan evaluations (Compare, Summary) and the safe-spending search run in a pool of Web Workers
  (up to 4, one fewer than the CPU cores), so typing and clicking never wait for them. Scenario columns run in
  parallel. A newer task for the same chart replaces its queued older one; the hooks keep showing the last
  result ("Updating…") until the new one arrives.
- The typical-returns projection (about a millisecond) stays on the main thread. Ask Claude's tools also run
  on the main thread. Without Worker support (tests), tasks run directly.
- Measured in Chrome: editing spending went from a 147 ms main-thread freeze to none; opening Compare with four
  columns from 584 ms to none.

## How the Monte Carlo works

- Each run draws a random return for every year from a **lognormal** distribution, using the
  average return and volatility assumptions (separate values before and after retirement).
- Inflation is random too: it drifts around your average inflation (AR(1), persistence 0.6, yearly
  shock 1.2%), so high-inflation years cluster together like they did in the 1970s.
- A run **succeeds** if the money covers spending every year up to the planning age.
- The success rate is the share of 1,000 runs that succeed. Percentile bands show the spread of balances.
- The random seed is fixed, so results stay stable while you edit inputs.

## Data flow

```
PlanForm ──(edits)──▶ planStore (Zustand, persisted) ──▶ Dashboard
                                                          │
                                                          ▼
                    engine.validatePlan(plan) → issues? show them instead of results
                              engine.runMonteCarlo(plan) · engine.projectPlan(plan)
                                                          │
                                                          ▼
                                     StatCards · ProbabilityChart · YearTable
```

## Planned additions (by phase)

| Phase | New files |
|---|---|
| 2: Realism | ✅ Monte Carlo · ✅ per-account tracking, withdrawal order, RMDs · ✅ federal tax · ✅ healthcare + HSA · ✅ other income · ✅ annuity purchase with comparison |
| 3: Scenarios | ✅ export/import · ✅ scenario comparison + stress tests · ✅ printable summary |
| Review A | ✅ typical (median) returns · ✅ early-withdrawal penalty · ✅ capital gains/NIIT · ✅ contribution limits |
| Review B | ✅ Roth conversions (fill the bracket) · ✅ IRMAA |
| Review C | ✅ fees + investment mix · ✅ spousal benefits · ✅ long-term care · ✅ guardrails + safe spending |
| 4: AI assistant | ✅ `src/ai/` + `pages/Ask.tsx` (bring-your-own-key, no server) |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server at http://localhost:5173/retirement/ |
| `npm test` | Run the engine unit tests (Vitest) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run lint` | Lint with oxlint |
| `npm run e2e:install` | One time: download the test browsers into `node_modules` |
| `npm run e2e` | Build for willitlast.app, then check every page in Chrome, Safari, iPhone 15, iPhone SE, Pixel 7, dark mode and the installed Firefox, plus the installed Edge on machines that have it (Playwright; failure screenshots in `.tmp/e2e/`) |
| `npm run e2e:live` | The same checks against https://willitlast.app after a deploy, in Chrome only (visible browser windows) |

## Calculator pages (SEO)

Each calculator is its own page at `willitlast.app/<name>/` so search engines can index it. The explanation, FAQ and
tax tables are plain HTML in `<name>/index.html`; only the calculator itself is React. To add one:
1. Put the math in `src/seo/<name>.ts` on top of the engine, with tests.
2. Add `<name>/index.html` (title, meta description, canonical URL, the disclaimer banner, the guide text) and an entry
   script in `src/seo/` that redirects `*.github.io` visitors and mounts the calculator and the theme switch. Copy
   `<script src="/theme-init.js">` and the `#theme-switch` placeholder from another page. Write tax years and yearly
   figures as tokens (`{{YEAR}}`, `{{REVIEWED}}`, …) and sources as `<!--SOURCE key: what it covers-->` with a key
   from `TAX_CONFIG.sources`; see the top of `build/taxYearPages.ts`.
3. Add the page to `PAGES` in `build/taxYearPages.ts` (that builds it and lists it in the sitemap), and link it from the
   planner's footer (`Footer.tsx`) and the other calculator pages' header nav.
4. Add a `/<name>/*` rule with `Cache-Control: … no-transform` to `public/_headers`, so Cloudflare doesn't add its
   analytics script to the page.

`src/seo/pages.test.ts` fails if a page has an unfilled token, a typed-in tax year, no `no-transform` rule, or no theme
script or switch.

Tax on added retirement income (a conversion, an RMD) comes from `src/seo/incomeTax.ts`, so every page agrees.

## Deployment

The live site is https://willitlast.app, a Cloudflare Workers static site (`wrangler.jsonc`). `public/_headers` sets its security headers (HSTS, no framing, nosniff, and a
Content-Security-Policy: scripts and styles from this site only, images also from `data:` URLs, network requests to
this site and api.anthropic.com for Ask Claude). `npm run preview` serves the same headers.
The build targets Vite's default "baseline widely available" browsers (Chrome/Edge 111+, Firefox 114+, Safari 16.4+).

Pushing to `main` runs `.github/workflows/deploy.yml`, which lints, tests, builds once per address, and publishes to
willitlast.app (with `npx wrangler deploy`, using the repo's Cloudflare secrets) and to GitHub Pages at
`https://<github-username>.github.io/retirement/`. No manual step is needed; run `npm run e2e:live` once the run
finishes. The GitHub Pages address now only redirects:
`main.tsx` sends any `*.github.io` visitor to willitlast.app, carrying their saved plan in a `#moved=…` fragment
(`store/move.ts`), which willitlast.app imports once if its own planner is still blank.
If the repo is renamed, update the default `base` in `vite.config.ts` to match.
